import type { ConfirmOptions } from './confirm-dialog'

/** One wording for leaving an unsaved note, whether by switching note or section. */
export const DISCARD_PROMPT: ConfirmOptions = {
  title: 'Ungespeicherte Änderungen verwerfen?',
  description: 'Die Änderungen an dieser Notiz gehen verloren.',
  confirmLabel: 'Verwerfen',
  cancelLabel: 'Weiter bearbeiten',
  destructive: true
}
