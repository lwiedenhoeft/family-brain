import {
  isStepCount,
  tool,
  type ToolSet,
  type LanguageModel,
  type ModelMessage,
  type UserContent
} from 'ai'
import { z } from 'zod'
import { completeText } from '../ai/complete'
import promptTemplate from '../../../resources/prompts/chief-of-staff.md?raw'
import parentLetterSkill from '../../../resources/prompts/skills/elternbrief-parser.md?raw'
import rampupTemplate from '../../../resources/prompts/skills/rampup-interviewer.md?raw'
import { RAMPUP_MODULES } from '../../shared/rampup'
import type { ActionProposal, ActionView, ChatMessage, ChatResult } from '../../shared/chat'
import type { EventsResult } from '../../shared/calendar'
import type { Settings } from '../../shared/settings'
import { MissingKeyError } from '../ai'
import { reportLlmError } from '../ai/errors'
import { InvalidNoteIdError } from '../vault/paths'
import type { Vault } from '../vault'
import { isDay, localToday } from '../tasks/dates'
import { TaskValidationError, validateTaskDraft, type TaskStore } from '../tasks'
import type { ActionRegistry } from './actions'
import { decideApproval } from './approval'
import type { Uploads } from './uploads'
import { emailToText } from './email'
import { CalendarAuthError, type CalendarApi } from '../google/calendar'

export const HISTORY_LIMIT = 20

const OFFSET = /(Z|[+-]\d{2}:\d{2})$/

/** e.g. "Europe/Berlin (UTC+01:00)"; the offset follows DST at `now`. */
export function timeZone(now: Date): string {
  const minutes = -now.getTimezoneOffset()
  const abs = Math.abs(minutes)
  const offset = `${minutes < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`
  return `${Intl.DateTimeFormat().resolvedOptions().timeZone} (UTC${offset})`
}

export interface ChatDeps {
  getModel: () => LanguageModel
  getSettings: () => Settings
  vault: Vault
  actions: ActionRegistry
  uploads: Uploads
  tasks: TaskStore
  /** Undefined when no Google account is connected; used to write events. */
  calendar?: () => CalendarApi | undefined
  /** Google plus .ics feeds; defaults to Google alone via `calendar`. */
  events?: (from: Date, to: Date) => Promise<EventsResult>
  /** Tasks whose text came in from Notion. */
  externalTaskIds?: () => Set<number>
  now?: () => Date
}

// Bounds every interview call; modules append short bullet sections, so real compasses stay far below.
export const COMPASS_LIMIT = 8000

export function systemPrompt(
  settings: Settings,
  now: Date,
  rampupModule?: number,
  compass = ''
): string {
  const profile =
    settings.activeProfile === 'shared'
      ? 'beide Eltern gemeinsam'
      : settings.profiles[settings.activeProfile]
  const module = rampupModule ? RAMPUP_MODULES[rampupModule - 1] : undefined
  const template = module ? rampupTemplate : promptTemplate
  const values: Record<string, string> = {
    date: now.toLocaleDateString('de-DE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }),
    profile,
    parentA: settings.profiles.a,
    parentB: settings.profiles.b,
    module: module?.title ?? '',
    topic: module?.topic ?? '',
    compass: compass.slice(0, COMPASS_LIMIT).trim() || '(noch leer)'
  }
  return template.replace(/\{\{(\w+)\}\}/g, (token, key: string) =>
    Object.hasOwn(values, key) ? values[key] : token
  )
}

const CALENDAR_PROBLEM = {
  disconnected: 'Kein Google-Kalender verbunden.',
  reauth: 'Die Verbindung zu Google muss erneuert werden.',
  // A Google outage is not an LLM failure; answering keeps the turn alive.
  unavailable: 'Google ist gerade nicht erreichbar.'
} as const

const OUTCOME: Record<ActionView['status'], string> = {
  pending: 'noch nicht entschieden',
  applied: 'von der Familie bestätigt',
  'auto-applied': 'automatisch übernommen',
  discarded: 'von der Familie verworfen'
}

/** Tells the model what became of its earlier proposals, including the family's edits. */
function outcomeNote(ids: string[], actions: ActionRegistry): string {
  return ids
    .map((id) => actions.get(id))
    .filter((a): a is ActionView => a !== undefined)
    .map((a) => {
      const final =
        a.kind === 'task.create' || a.kind === 'calendar.create'
          ? JSON.stringify(a.payload)
          : a.payload.content
      return `\n\n[Vorschlag „${a.summary}“: ${OUTCOME[a.status]}. Endgültiger Inhalt:\n${final}]`
    })
    .join('')
}

function toModelMessages(
  history: ChatMessage[],
  uploads: Uploads,
  actions: ActionRegistry
): ModelMessage[] {
  return history.slice(-HISTORY_LIMIT).map((m): ModelMessage => {
    if (m.role === 'assistant')
      return { role: 'assistant', content: m.text + outcomeNote(m.actionIds ?? [], actions) }
    const content: Exclude<UserContent, string> = [{ type: 'text', text: m.text }]
    for (const id of m.uploads ?? []) {
      const { bytes, kind } = uploads.load(id)
      content.push(
        kind.part === 'image'
          ? { type: 'image', image: bytes, mediaType: kind.mediaType }
          : kind.part === 'text'
            ? { type: 'text', text: emailToText(bytes) }
            : { type: 'file', data: bytes, mediaType: kind.mediaType }
      )
    }
    return { role: 'user', content }
  })
}

export function readCompass(vault: Vault): string {
  try {
    return vault.read('familienkompass.md')
  } catch {
    return ''
  }
}

export interface ChatMode {
  /** 1-based ramp-up module; switches prompt and adds the module-closing tool. */
  rampupModule?: number
}

export function createChat(deps: ChatDeps) {
  return async function send(history: ChatMessage[], mode: ChatMode = {}): Promise<ChatResult> {
    const settings = deps.getSettings()
    // Calendar events and tasks edited in Notion are third-party text; once read, this turn's proposals need confirmation.
    let externalRead = false
    const hasExternalContent = (): boolean =>
      externalRead || history.some((m) => m.external === true || (m.uploads?.length ?? 0) > 0)
    const proposed: ActionView[] = []
    const readEvents =
      deps.events ??
      (async (from: Date, to: Date): Promise<EventsResult> => {
        const cal = deps.calendar?.()
        if (!cal) return { ok: false, reason: 'disconnected' }
        try {
          return {
            ok: true,
            value: await cal.listEvents(
              settings.calendars.visible,
              from.toISOString(),
              to.toISOString()
            )
          }
        } catch (error) {
          return {
            ok: false,
            reason: error instanceof CalendarAuthError ? 'reauth' : 'unavailable'
          }
        }
      })

    const propose = async (
      proposal: ActionProposal,
      summary: string,
      external = false,
      opts: { forceAsk?: boolean; tag?: string } = {}
    ): Promise<string> => {
      const auto =
        !opts.forceAsk &&
        decideApproval({
          external,
          autoApproveLocal: settings.autoApproveLocal,
          hasExternalContent: hasExternalContent()
        }) === 'auto'
      const action = await deps.actions.propose(proposal, summary, {
        // Derived from external content counts as external, so the card can say why it asks.
        external: external || hasExternalContent(),
        auto,
        tag: opts.tag
      })
      proposed.push(action)
      return auto ? 'Ausgeführt.' : 'Vorschlag erstellt, wartet auf Bestätigung der Familie.'
    }

    // Invalid ids come from the model; answer with a tool error instead of crashing the turn.
    const guarded = async <T>(fn: () => T | Promise<T>): Promise<T | string> => {
      try {
        return await fn()
      } catch (error) {
        if (error instanceof InvalidNoteIdError) return `Ungültige Notiz-ID: ${error.message}`
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 'Diese Notiz gibt es nicht.'
        if (error instanceof TaskValidationError) return `Ungültige Aufgabe: ${error.message}`
        if (error instanceof CalendarAuthError)
          return 'Die Verbindung zu Google muss erneuert werden. Bitte die Familie, sich in den Einstellungen neu anzumelden.'
        throw error
      }
    }

    const tools = {
      wissen_suchen: tool({
        description: 'Durchsucht das Familienwissen. Liefert Treffer mit id, Titel und Ausschnitt.',
        inputSchema: z.object({ query: z.string().describe('Suchwörter') }),
        execute: async ({ query }) => deps.vault.search(query)
      }),
      wissen_lesen: tool({
        description:
          'Liest eine Notiz vollständig. id z. B. "familienkompass.md" oder "wissen/arzt.md".',
        inputSchema: z.object({ id: z.string() }),
        execute: async ({ id }) => guarded(() => deps.vault.read(id))
      }),
      notiz_anlegen: tool({
        description: 'Schlägt eine neue Notiz vor. inhalt ist Markdown und beginnt mit "# Titel".',
        inputSchema: z.object({
          titel: z.string(),
          inhalt: z.string(),
          zusammenfassung: z.string().describe('Ein Satz für die Familie')
        }),
        execute: async ({ titel, inhalt, zusammenfassung }) =>
          propose(
            { kind: 'vault.create', payload: { target: titel, content: inhalt } },
            zusammenfassung
          )
      }),
      aufgaben_auflisten: tool({
        description:
          'Listet offene Aufgaben (id, Titel, Fälligkeit YYYY-MM-DD, Zuständigkeit a/b/shared, Wiederholung).',
        inputSchema: z.object({}),
        execute: async () => {
          const open = deps.tasks.list(false)
          const external = deps.externalTaskIds?.() ?? new Set<number>()
          externalRead ||= open.some((t) => external.has(t.id))
          return open.map(({ updatedAt: _, ...t }) => t)
        }
      }),
      aufgabe_anlegen: tool({
        description: `Schlägt eine Aufgabe vor. Heute ist ${localToday(deps.now?.() ?? new Date())}. Datum als YYYY-MM-DD.`,
        inputSchema: z.object({
          titel: z.string(),
          faellig: z.string().nullable().describe('YYYY-MM-DD oder null'),
          zustaendig: z.enum(['a', 'b', 'shared']).describe('a/b = Elternteil, shared = gemeinsam'),
          wiederholung: z
            .discriminatedUnion('kind', [
              z.object({ kind: z.literal('daily') }),
              z.object({ kind: z.literal('weeks'), n: z.number().int().min(1).max(52) }),
              z.object({
                kind: z.literal('weekday'),
                day: z.number().int().min(0).max(6).describe('0 = Sonntag')
              }),
              z.object({ kind: z.literal('monthday'), day: z.number().int().min(1).max(31) })
            ])
            .nullable(),
          zusammenfassung: z.string().describe('Ein Satz für die Familie')
        }),
        execute: async ({ titel, faellig, zustaendig, wiederholung, zusammenfassung }) =>
          guarded(() => {
            const payload = {
              title: titel,
              due: faellig,
              assignee: zustaendig,
              recurrence: wiederholung
            }
            validateTaskDraft(payload)
            return propose({ kind: 'task.create', payload }, zusammenfassung)
          })
      }),
      termine_lesen: tool({
        description:
          'Liest Termine aus den ausgewählten Google-Kalendern und den Kalender-Abos (.ics). Zeitraum als ISO-Datum/-Zeit.',
        inputSchema: z.object({ von: z.string(), bis: z.string() }),
        execute: async ({ von, bis }) =>
          guarded(async () => {
            if (Number.isNaN(Date.parse(von)) || Number.isNaN(Date.parse(bis)))
              return `Ungültiger Zeitraum: ${von} bis ${bis}`
            const r = await readEvents(new Date(von), new Date(bis))
            if (!r.ok) return CALENDAR_PROBLEM[r.reason]
            // Google and feed texts are third-party content: from here on this turn always asks.
            externalRead ||= r.value.length > 0
            // Only what the model needs: no calendar ids (Google ids are often e-mail addresses).
            const termine = r.value.map(({ title, start, end, allDay }) => ({
              title,
              start,
              end,
              allDay
            }))
            return r.google ? { termine, hinweis: CALENDAR_PROBLEM[r.google] } : termine
          })
      }),
      termin_anlegen: tool({
        description: `Schlägt einen Kalendertermin vor; er wird erst nach Bestätigung eingetragen. Mit Uhrzeit: ISO mit Zeitzonen-Offset (z. B. 2026-11-11T17:00:00+01:00); die Familie lebt in der Zeitzone ${timeZone(deps.now?.() ?? new Date())}. Ganztägig: YYYY-MM-DD und ganztaegig=true.`,
        inputSchema: z.object({
          titel: z.string(),
          beginn: z.string(),
          ende: z.string().nullable(),
          ganztaegig: z.boolean(),
          zusammenfassung: z.string().describe('Ein Satz für die Familie')
        }),
        execute: async ({ titel, beginn, ende, ganztaegig, zusammenfassung }) =>
          guarded(async () => {
            if (!deps.calendar?.())
              return 'Kein Google-Kalender verbunden. Bitte die Familie, ihn in den Einstellungen zu verbinden.'
            if (!titel.trim()) return 'Der Termin braucht einen Titel.'
            // Google rejects timed events without an offset unless a time zone is sent along.
            const timed = (v: string): boolean => OFFSET.test(v) && !Number.isNaN(Date.parse(v))
            const valid = ganztaegig
              ? isDay(beginn) && (!ende || isDay(ende))
              : timed(beginn) && (!ende || timed(ende))
            if (!valid) return `Ungültiges Datum: ${beginn}${ende ? ` bis ${ende}` : ''}`
            // All-day ends are exclusive, so an equal end would be an empty range too.
            if (ende && (ganztaegig ? ende <= beginn : Date.parse(ende) <= Date.parse(beginn)))
              return 'Das Ende muss nach dem Beginn liegen.'
            // Calendar entries leave the machine, so they always need the family's confirmation.
            // forceAsk, not external: the card must not claim third-party content where there was none.
            return propose(
              {
                kind: 'calendar.create',
                payload: { title: titel, start: beginn, end: ende, allDay: ganztaegig }
              },
              zusammenfassung,
              false,
              { forceAsk: true }
            )
          })
      }),
      notiz_aendern: tool({
        description: 'Schlägt den vollständigen neuen Inhalt einer bestehenden Notiz vor.',
        inputSchema: z.object({
          id: z.string(),
          inhalt: z.string(),
          zusammenfassung: z.string().describe('Ein Satz für die Familie')
        }),
        execute: async ({ id, inhalt, zusammenfassung }) =>
          guarded(() => {
            deps.vault.read(id)
            return propose(
              { kind: 'vault.write', payload: { target: id, content: inhalt } },
              zusammenfassung
            )
          })
      })
    }

    const rampupTools: ToolSet = mode.rampupModule
      ? {
          modul_abschliessen: tool({
            description:
              'Schließt das Kennenlern-Modul ab: schlägt vor, den Abschnitt an den Familienkompass anzuhängen.',
            inputSchema: z.object({
              abschnitt: z.string().describe('Markdown, beginnt mit "## <Modul>"'),
              zusammenfassung: z.string()
            }),
            execute: async ({ abschnitt, zusammenfassung }) => {
              const current = deps.vault.read('familienkompass.md').trimEnd()
              // Ramp-up writes the family's identity document: always confirmed, never auto-applied.
              return propose(
                {
                  kind: 'vault.write',
                  payload: {
                    target: 'familienkompass.md',
                    content: `${current}\n\n${abschnitt.trim()}\n`
                  }
                },
                zusammenfassung,
                false,
                {
                  forceAsk: true,
                  tag: `rampup:${mode.rampupModule}`
                }
              )
            }
          })
        }
      : {}

    try {
      const text = await completeText({
        model: deps.getModel(),
        // The interview gets the compass up front: told to read it via tool, models claimed to have read it before calling.
        system:
          systemPrompt(
            settings,
            deps.now?.() ?? new Date(),
            mode.rampupModule,
            mode.rampupModule ? readCompass(deps.vault) : ''
          ) +
          // Only while an attachment is in the conversation: the guide costs tokens on every other turn.
          (!mode.rampupModule && history.some((m) => m.uploads?.length)
            ? `\n\n${parentLetterSkill}`
            : ''),
        messages: toModelMessages(history, deps.uploads, deps.actions),
        // Ramp-up writes only through modul_abschliessen, which always asks; other writers would bypass that.
        tools: mode.rampupModule
          ? { wissen_suchen: tools.wissen_suchen, wissen_lesen: tools.wissen_lesen, ...rampupTools }
          : tools,
        stopWhen: isStepCount(6),
        maxRetries: 0,
        // Anthropic caches only on opt-in; chat tool loops and follow-ups reuse the prefix within minutes.
        ...(settings.provider === 'anthropic'
          ? { providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } }
          : {})
      })
      return { ok: true, text, actions: proposed, external: externalRead }
    } catch (error) {
      // Proposals made before the failure still exist (auto-applied ones are already written), so report them.
      if (error instanceof MissingKeyError)
        return { ok: false, reason: 'no-key', actions: proposed, external: externalRead }
      return {
        ok: false,
        reason: reportLlmError(error, settings.provider),
        actions: proposed,
        external: externalRead
      }
    }
  }
}
