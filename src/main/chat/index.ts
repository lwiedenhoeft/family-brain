import { generateText, isStepCount, tool, type LanguageModel, type ModelMessage, type UserContent } from 'ai'
import { z } from 'zod'
import promptTemplate from '../../../resources/prompts/chief-of-staff.md?raw'
import type { ActionProposal, ActionView, ChatMessage, ChatResult } from '../../shared/chat'
import type { Settings } from '../../shared/settings'
import { MissingKeyError } from '../ai'
import { classifyLlmError } from '../ai/errors'
import { InvalidNoteIdError } from '../vault/paths'
import type { Vault } from '../vault'
import { localToday } from '../tasks/dates'
import { TaskValidationError, validateTaskDraft, type TaskStore } from '../tasks'
import type { ActionRegistry } from './actions'
import { decideApproval } from './approval'
import type { Uploads } from './uploads'

export const HISTORY_LIMIT = 20

export interface ChatDeps {
  getModel: () => LanguageModel
  getSettings: () => Settings
  vault: Vault
  actions: ActionRegistry
  uploads: Uploads
  tasks: TaskStore
  now?: () => Date
}

export function systemPrompt(settings: Settings, now: Date): string {
  const profile = settings.activeProfile === 'shared' ? 'beide Eltern gemeinsam' : settings.profiles[settings.activeProfile]
  return promptTemplate
    .replace('{{date}}', now.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
    .replace('{{profile}}', profile)
    .replaceAll('{{parentA}}', settings.profiles.a)
    .replaceAll('{{parentB}}', settings.profiles.b)
}

function toModelMessages(history: ChatMessage[], uploads: Uploads): ModelMessage[] {
  return history.slice(-HISTORY_LIMIT).map((m): ModelMessage => {
    if (m.role === 'assistant') return { role: 'assistant', content: m.text }
    const content: Exclude<UserContent, string> = [{ type: 'text', text: m.text }]
    for (const id of m.uploads ?? []) {
      const { bytes, kind } = uploads.load(id)
      content.push(kind.part === 'image' ? { type: 'image', image: bytes, mediaType: kind.mediaType } : { type: 'file', data: bytes, mediaType: kind.mediaType })
    }
    return { role: 'user', content }
  })
}

export function createChat(deps: ChatDeps) {
  return async function send(history: ChatMessage[]): Promise<ChatResult> {
    const settings = deps.getSettings()
    const conversationHasUpload = history.some((m) => (m.uploads?.length ?? 0) > 0)
    const proposed: ActionView[] = []

    const propose = (proposal: ActionProposal, summary: string): string => {
      const auto = decideApproval({ external: false, autoApproveLocal: settings.autoApproveLocal, conversationHasUpload }) === 'auto'
      const action = deps.actions.propose(proposal, summary, { external: false, auto })
      proposed.push(action)
      return auto ? 'Ausgeführt.' : 'Vorschlag erstellt, wartet auf Bestätigung der Familie.'
    }

    // Invalid ids come from the model; answer with a tool error instead of crashing the turn.
    const guarded = <T>(fn: () => T): T | string => {
      try {
        return fn()
      } catch (error) {
        if (error instanceof InvalidNoteIdError) return `Ungültige Notiz-ID: ${error.message}`
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 'Diese Notiz gibt es nicht.'
        if (error instanceof TaskValidationError) return `Ungültige Aufgabe: ${error.message}`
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
        description: 'Liest eine Notiz vollständig. id z. B. "familienkompass.md" oder "wissen/arzt.md".',
        inputSchema: z.object({ id: z.string() }),
        execute: async ({ id }) => guarded(() => deps.vault.read(id))
      }),
      notiz_anlegen: tool({
        description: 'Schlägt eine neue Notiz vor. inhalt ist Markdown und beginnt mit "# Titel".',
        inputSchema: z.object({ titel: z.string(), inhalt: z.string(), zusammenfassung: z.string().describe('Ein Satz für die Familie') }),
        execute: async ({ titel, inhalt, zusammenfassung }) => propose({ kind: 'vault.create', payload: { target: titel, content: inhalt } }, zusammenfassung)
      }),
      aufgaben_auflisten: tool({
        description: 'Listet offene Aufgaben (id, Titel, Fälligkeit YYYY-MM-DD, Zuständigkeit a/b/shared, Wiederholung).',
        inputSchema: z.object({}),
        execute: async () => deps.tasks.list(false)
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
              z.object({ kind: z.literal('weekday'), day: z.number().int().min(0).max(6).describe('0 = Sonntag') }),
              z.object({ kind: z.literal('monthday'), day: z.number().int().min(1).max(31) })
            ])
            .nullable(),
          zusammenfassung: z.string().describe('Ein Satz für die Familie')
        }),
        execute: async ({ titel, faellig, zustaendig, wiederholung, zusammenfassung }) =>
          guarded(() => {
            const payload = { title: titel, due: faellig, assignee: zustaendig, recurrence: wiederholung }
            validateTaskDraft(payload)
            return propose({ kind: 'task.create', payload }, zusammenfassung)
          })
      }),
      notiz_aendern: tool({
        description: 'Schlägt den vollständigen neuen Inhalt einer bestehenden Notiz vor.',
        inputSchema: z.object({ id: z.string(), inhalt: z.string(), zusammenfassung: z.string().describe('Ein Satz für die Familie') }),
        execute: async ({ id, inhalt, zusammenfassung }) =>
          guarded(() => {
            deps.vault.read(id)
            return propose({ kind: 'vault.write', payload: { target: id, content: inhalt } }, zusammenfassung)
          })
      })
    }

    try {
      const result = await generateText({
        model: deps.getModel(),
        system: systemPrompt(settings, deps.now?.() ?? new Date()),
        messages: toModelMessages(history, deps.uploads),
        tools,
        stopWhen: isStepCount(6),
        maxRetries: 0
      })
      return { ok: true, text: result.text, actions: proposed }
    } catch (error) {
      if (error instanceof MissingKeyError) return { ok: false, reason: 'no-key' }
      return { ok: false, reason: classifyLlmError(error) }
    }
  }
}
