/** Suggested text when a document arrives from outside the chat; the user still decides to send. */
export const ATTACHMENT_PROMPT =
  'Bitte werte den Anhang aus: Termine, Aufgaben und was wir uns merken sollten.'

/** Files on the clipboard (a screenshot); text pastes are left to the field. */
export function pastedFiles(e: React.ClipboardEvent): File[] {
  const files = Array.from(e.clipboardData.files)
  if (files.length) e.preventDefault()
  return files
}
