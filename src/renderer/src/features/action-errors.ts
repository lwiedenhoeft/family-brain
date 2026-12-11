/** German text for a failed confirm; `message` is the main-side error text. */
export function confirmErrorText(message: string): string {
  return message.includes('changed since')
    ? 'Die Notiz wurde inzwischen geändert. Bitte die KI um einen neuen Vorschlag.'
    : message.includes('Google authorization expired')
      ? 'Die Verbindung zu Google muss erneuert werden. Bitte in den Einstellungen neu anmelden.'
      : 'Das hat nicht geklappt. Bitte erneut versuchen.'
}
