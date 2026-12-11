import { Alert, AlertDescription, AlertTitle } from '@renderer/components/ui/alert'
import { Button } from '@renderer/components/ui/button'
import { CHATGPT_USAGE_URL, type KeyTestResult } from '../../../shared/settings'

type Reason = Extract<KeyTestResult, { ok: false }>['reason']

export const LLM_ERROR_TEXT: Record<Reason, string> = {
  'invalid-key': 'Der Key wurde abgelehnt. Bitte prüfen Sie, ob er vollständig kopiert wurde.',
  quota:
    'Das Kontingent beim KI-Anbieter ist erschöpft. Bitte später erneut versuchen oder das Kontingent beim Anbieter prüfen.',
  unavailable:
    'Der KI-Anbieter ist gerade nicht erreichbar. Bitte Internetverbindung prüfen und später erneut versuchen.',
  'no-key': 'Für den gewählten KI-Anbieter ist kein Key gespeichert.',
  unknown:
    'Beim KI-Anbieter ist ein unbekannter Fehler aufgetreten. Bitte den Modellnamen in den Einstellungen prüfen.',
  'plan-quota':
    'Das Kontingent Ihres ChatGPT-Abos ist für den Moment aufgebraucht. Es wird mit anderen Apps geteilt, die Ihr Abo nutzen.',
  'not-eligible':
    'Ihr ChatGPT-Konto kann in Family Brain nicht genutzt werden (nötig ist ChatGPT Plus oder Pro).',
  'signed-out': 'Die Verbindung zu ChatGPT wurde getrennt. Bitte melden Sie sich erneut an.',
  'plan-model':
    'Dieses Modell ist mit Ihrem ChatGPT-Abo nicht verfügbar. Bitte den Modellnamen in den Einstellungen prüfen.',
  'encryption-unavailable':
    'Der Key kann nicht sicher gespeichert werden, weil kein Schlüsselbund verfügbar ist. Bitte einen Schlüsselbund einrichten (z. B. GNOME Keyring oder KWallet) und die App neu starten.'
}

export function LlmErrorNotice({
  reason,
  onOpenSettings
}: {
  reason: Reason
  onOpenSettings?: () => void
}): React.JSX.Element {
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>Es hat nicht geklappt</AlertTitle>
      <AlertDescription>
        <p>{LLM_ERROR_TEXT[reason]}</p>
        {reason === 'plan-quota' && (
          <a
            href={CHATGPT_USAGE_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block underline"
          >
            Nutzung in den ChatGPT-Einstellungen ansehen
          </a>
        )}
        {onOpenSettings && (
          <Button variant="outline" size="sm" className="mt-2" onClick={onOpenSettings}>
            Zu den Einstellungen
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )
}
