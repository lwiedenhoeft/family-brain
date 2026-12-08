import { generateText, isStepCount, tool, type LanguageModel, type ModelMessage, type UserContent } from 'ai'
import { z } from 'zod'
import promptTemplate from '../../../resources/prompts/chief-of-staff.md?raw'
import type { ActionView, ChatMessage, ChatResult } from '../../shared/chat'
import type { Settings } from '../../shared/settings'
import { MissingKeyError } from '../ai'
import { classifyLlmError } from '../ai/errors'
import { InvalidNoteIdError } from '../vault/paths'
import type { Vault } from '../vault'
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
  now?: () => Date
}

export function systemPrompt(settings: Settings, now: Date): string {
  const profile = settings.activeProfile === 'shared' ? 'beide Eltern gemeinsam' : settings.profiles[settings.activeProfile]
  return promptTemplate
    .replace('{{date}}', now.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
    .replace('{{profile}}', profile)
    .replace('{{parentA}}', settings.profiles.a)
    .replace('{{parentB}}', settings.profiles.b)
}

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
    .map((a) => `\n\n[Vorschlag „${a.summary}“: ${OUTCOME[a.status]}. Endgültiger Inhalt:\n${a.payload.content}]`)
    .join('')
}

function toModelMessages(history: ChatMessage[], uploads: Uploads, actions: ActionRegistry): ModelMessage[] {
  return history.slice(-HISTORY_LIMIT).map((m): ModelMessage => {
    if (m.role === 'assistant') return { role: 'assistant', content: m.text + outcomeNote(m.actionIds ?? [], actions) }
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

    const propose = (kind: ActionView['kind'], summary: string, target: string, content: string): string => {
      const auto = decideApproval({ external: false, autoApproveLocal: settings.autoApproveLocal, conversationHasUpload }) === 'auto'
      const action = deps.actions.propose(kind, summary, { target, content }, { external: false, auto })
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
        execute: async ({ titel, inhalt, zusammenfassung }) => propose('vault.create', zusammenfassung, titel, inhalt)
      }),
      notiz_aendern: tool({
        description: 'Schlägt den vollständigen neuen Inhalt einer bestehenden Notiz vor.',
        inputSchema: z.object({ id: z.string(), inhalt: z.string(), zusammenfassung: z.string().describe('Ein Satz für die Familie') }),
        execute: async ({ id, inhalt, zusammenfassung }) =>
          guarded(() => {
            deps.vault.read(id)
            return propose('vault.write', zusammenfassung, id, inhalt)
          })
      })
    }

    try {
      const result = await generateText({
        model: deps.getModel(),
        system: systemPrompt(settings, deps.now?.() ?? new Date()),
        messages: toModelMessages(history, deps.uploads, deps.actions),
        tools,
        stopWhen: isStepCount(6),
        maxRetries: 0
      })
      return { ok: true, text: result.text, actions: proposed }
    } catch (error) {
      // Proposals made before the failure still exist (auto-applied ones are already written), so report them.
      if (error instanceof MissingKeyError) return { ok: false, reason: 'no-key', actions: proposed }
      return { ok: false, reason: classifyLlmError(error), actions: proposed }
    }
  }
}
