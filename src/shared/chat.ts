import type { EventDraft } from './calendar'
import type { TaskDraft } from './tasks'

export type ActionStatus = 'pending' | 'applied' | 'auto-applied' | 'discarded'

export interface NotePayload {
  /** Note id for vault.write, title for vault.create. */
  target: string
  content: string
}

export type ActionProposal =
  | { kind: 'vault.create' | 'vault.write'; payload: NotePayload }
  | { kind: 'task.create'; payload: TaskDraft }
  | { kind: 'calendar.create'; payload: EventDraft }

export type ActionKind = ActionProposal['kind']
export type ActionPayload = ActionProposal['payload']

export type ActionView = ActionProposal & {
  id: string
  summary: string
  external: boolean
  status: ActionStatus
}

/** One card's outcome of "Alle bestätigen"; `error` is the main-side message the card maps to German. */
export type BulkConfirmResult =
  { id: string; ok: true; action: ActionView } | { id: string; ok: false; error: string }

export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  uploads?: string[]
  /** Proposals made in this assistant turn; main looks up their current outcome for the model. */
  actionIds?: string[]
  /** This assistant turn read third-party text (calendar, tasks from Notion); it stays in the model's context, so later turns ask too. */
  external?: boolean
}

export type ChatResult =
  | { ok: true; text: string; actions: ActionView[]; external: boolean }
  | {
      ok: false
      reason: import('./settings').LlmErrorKind
      actions: ActionView[]
      external: boolean
    }

export type UploadResult =
  { ok: true; id: string } | { ok: false; reason: 'too-large' | 'unsupported-type' }

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
