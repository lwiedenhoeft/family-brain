import { generateText, type LanguageModel } from 'ai'
import { desc, eq } from 'drizzle-orm'
import template from '../../../resources/prompts/skills/wochenbriefing.md?raw'
import type { BriefingView } from '../../shared/briefing'
import type { EventView } from '../../shared/calendar'
import type { LlmErrorKind, Settings } from '../../shared/settings'
import { MissingKeyError } from '../ai'
import { classifyLlmError } from '../ai/errors'
import type { Db } from '../db'
import { briefings, jobs } from '../db/schema'
import { addDays, localToday } from '../tasks/dates'
import type { TaskStore } from '../tasks'
import { isDue } from './schedule'

const JOB = 'weekly-briefing'

export interface BriefingDeps {
  db: Db
  getModel: () => LanguageModel
  getSettings: () => Settings
  tasks: TaskStore
  /** Events of the next 7 days, or undefined without a working calendar. */
  events: () => Promise<EventView[] | undefined>
  now?: () => Date
}

export function createBriefings(deps: BriefingDeps) {
  const now = (): Date => deps.now?.() ?? new Date()
  const toView = (r: typeof briefings.$inferSelect): BriefingView => ({ id: r.id, createdAt: r.createdAt, text: r.text, error: r.error as LlmErrorKind | null })
  let running: Promise<BriefingView> | undefined

  async function create(): Promise<BriefingView> {
    const settings = deps.getSettings()
    const today = localToday(now())
    const open = deps.tasks.list(false)
    const events = await deps.events().catch(() => undefined)
    const prompt = template
      .replace('{{date}}', now().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
      .replace('{{parentA}}', settings.profiles.a)
      .replace('{{parentB}}', settings.profiles.b)
      .replace('{{events}}', JSON.stringify(events ?? []))
      .replace('{{overdue}}', JSON.stringify(open.filter((t) => t.due && t.due < today)))
      .replace('{{upcoming}}', JSON.stringify(open.filter((t) => t.due && t.due >= today && t.due <= addDays(today, 7))))
      .replace('{{calendarNote}}', events ? '' : 'Hinweis: Kein Google-Kalender verbunden – erwähne kurz, dass Termine fehlen.')

    let text: string | null = null
    let error: LlmErrorKind | null = null
    try {
      text = (await generateText({ model: deps.getModel(), prompt, maxRetries: 0 })).text.trim()
    } catch (e) {
      error = e instanceof MissingKeyError ? 'no-key' : classifyLlmError(e)
    }
    const stamp = now().toISOString()
    // last_run is set even on failure: a missing key must not trigger a retry every minute.
    deps.db.insert(jobs).values({ name: JOB, lastRun: stamp }).onConflictDoUpdate({ target: jobs.name, set: { lastRun: stamp } }).run()
    return toView(deps.db.insert(briefings).values({ createdAt: stamp, text, error }).returning().get())
  }

  return {
    /** Runs at most once at a time. */
    runNow(): Promise<BriefingView> {
      running ??= create().finally(() => (running = undefined))
      return running
    },

    async tick(): Promise<BriefingView | undefined> {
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
