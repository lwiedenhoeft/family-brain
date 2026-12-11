import type { LanguageModel } from 'ai'
import { desc, eq } from 'drizzle-orm'
import template from '../../../resources/prompts/skills/wochenbriefing.md?raw'
import type { BriefingView } from '../../shared/briefing'
import type { EventsResult, EventView } from '../../shared/calendar'
import type { LlmErrorKind, Settings } from '../../shared/settings'
import { MissingKeyError } from '../ai'
import { COMPASS_LIMIT } from '../chat'
import { completeText } from '../ai/complete'
import { reportLlmError } from '../ai/errors'
import type { Db } from '../db'
import { briefings, jobs } from '../db/schema'
import { addDays, localToday } from '../tasks/dates'
import type { TaskStore } from '../tasks'
import { isDue } from './schedule'

const JOB = 'weekly-briefing'
const RADAR_DAYS = 45

const eventDay = (e: EventView): string => (e.allDay ? e.start : localToday(new Date(e.start)))

export interface BriefingDeps {
  db: Db
  getModel: () => LanguageModel
  getSettings: () => Settings
  tasks: TaskStore
  /** Google and .ics events in [from, to). */
  events: (from: Date, to: Date) => Promise<EventsResult>
  /** The family compass (birthdays, school dates); may be empty. */
  compass?: () => string
  now?: () => Date
}

const CALENDAR_NOTE = {
  disconnected: 'Kein Google-Kalender verbunden.',
  reauth: 'Die Verbindung zu Google muss erneuert werden.',
  unavailable: 'Google-Kalender war nicht erreichbar.'
} as const

export function createBriefings(deps: BriefingDeps) {
  const now = (): Date => deps.now?.() ?? new Date()
  const toView = (r: typeof briefings.$inferSelect): BriefingView => ({
    id: r.id,
    createdAt: r.createdAt,
    text: r.text,
    error: r.error as LlmErrorKind | null
  })
  let running: Promise<BriefingView> | undefined

  async function create(): Promise<BriefingView> {
    const settings = deps.getSettings()
    const today = localToday(now())
    const open = deps.tasks.list(false)
    const start = new Date(now())
    start.setHours(0, 0, 0, 0)
    const end = new Date(start)
    end.setDate(end.getDate() + RADAR_DAYS + 1)
    const events = await deps
      .events(start, end)
      .catch((): EventsResult => ({ ok: false, reason: 'unavailable' }))
    const all = events.ok ? events.value : []
    // Week = today..+7, lead time = +8..+45, both by the local day an event starts on.
    const weekEnd = addDays(today, 7)
    const thisWeek = all.filter((e) => eventDay(e) <= weekEnd)
    const radarEnd = addDays(today, RADAR_DAYS)
    const later = all.filter((e) => eventDay(e) > weekEnd && eventDay(e) <= radarEnd)
    const event = (e: EventView): object => ({
      titel: e.title,
      beginn: e.start,
      ende: e.end,
      ganztaegig: e.allDay
    })
    const problem = events.ok ? events.google : events.reason
    const vars: Record<string, string> = {
      date: now().toLocaleDateString('de-DE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }),
      parentA: settings.profiles.a,
      parentB: settings.profiles.b
    }
    // One pass with a function: names can't inject placeholders or `$&` patterns.
    const system = template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? '')
    const who = { a: settings.profiles.a, b: settings.profiles.b, shared: 'gemeinsam' } as const
    // Only what the text needs leaves the machine: no ids, no calendar ids (often e-mail addresses).
    const task = (t: (typeof open)[number]): object => ({
      titel: t.title,
      faellig: t.due,
      zustaendig: who[t.assignee]
    })
    // Data goes in the user message, instructions in system: event titles are third-party text.
    const prompt = JSON.stringify({
      termine: thisWeek.map(event),
      ueberfaellig: open.filter((t) => t.due && t.due < today).map(task),
      faellig: open.filter((t) => t.due && t.due >= today && t.due <= weekEnd).map(task),
      vorlauf: {
        termine: later.map(event),
        aufgaben: open.filter((t) => t.due && t.due > weekEnd && t.due <= radarEnd).map(task)
      },
      kompass: deps.compass?.().slice(0, COMPASS_LIMIT).trim() || null,
      kalenderHinweis: problem ? CALENDAR_NOTE[problem] : null
    })

    let text: string | null = null
    let error: LlmErrorKind | null = null
    try {
      text =
        (await completeText({ model: deps.getModel(), system, prompt, maxRetries: 0 })).trim() ||
        null
      if (!text) error = 'unknown'
    } catch (e) {
      error = e instanceof MissingKeyError ? 'no-key' : reportLlmError(e, settings.provider)
    }
    const stamp = now().toISOString()
    // last_run is set even on failure: a missing key must not trigger a retry every minute.
    return deps.db.transaction((tx) => {
      tx.insert(jobs)
        .values({ name: JOB, lastRun: stamp })
        .onConflictDoUpdate({ target: jobs.name, set: { lastRun: stamp } })
        .run()
      return toView(
        tx.insert(briefings).values({ createdAt: stamp, text, error }).returning().get()
      )
    })
  }

  return {
    /** Runs at most once at a time. */
    runNow(): Promise<BriefingView> {
      running ??= create().finally(() => (running = undefined))
      return running
    },

    async tick(): Promise<BriefingView | undefined> {
      // Before setup there is no key yet; running now would only store a 'no-key' card and skip the week.
      if (!deps.getSettings().onboardingDone) return undefined
      const row = deps.db.select().from(jobs).where(eq(jobs.name, JOB)).get()
      const s = deps.getSettings().briefing
      if (!isDue(now(), row ? new Date(row.lastRun) : null, s)) return undefined
      return this.runNow()
    },

    latest(): BriefingView | null {
      const r = deps.db.select().from(briefings).orderBy(desc(briefings.id)).limit(1).get()
      return r && !r.dismissed ? toView(r) : null
    },

    dismiss(id: number): void {
      deps.db.update(briefings).set({ dismissed: true }).where(eq(briefings.id, id)).run()
    }
  }
}

export type Briefings = ReturnType<typeof createBriefings>
