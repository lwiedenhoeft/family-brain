import { PRIVACY_URL } from '../../../shared/settings'

export function CrashReportInfo(): React.JSX.Element {
  return (
    <div className="space-y-2 text-sm">
      <p>
        <strong>Was gesendet wird:</strong> nur technische Angaben zu einem Absturz – Fehlerart,
        Stelle im Programmcode, App-Version, Betriebssystem und welcher KI-Anbieter gewählt ist.
      </p>
      <p>
        <strong>Was nie gesendet wird:</strong> Ihre Notizen, Chats, Termine, Namen, Dateipfade mit
        Ihrem Benutzernamen oder Fehlermeldungstexte.
      </p>
      <p>
        <strong>Wohin:</strong> an den Dienst Sentry, gespeichert in einem Rechenzentrum in der EU.
      </p>
      <p>
        Was die App sonst wohin sendet, steht in der{' '}
        <a href={PRIVACY_URL} target="_blank" rel="noreferrer" className="underline">
          Datenschutzerklärung
        </a>
        .
      </p>
    </div>
  )
}
