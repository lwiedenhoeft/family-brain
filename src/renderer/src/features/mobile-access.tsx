import { Alert, AlertDescription, AlertTitle } from '@renderer/components/ui/alert'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Label } from '@renderer/components/ui/label'
import { useCallback, useEffect, useRef, useState } from 'react'
import { MOBILE_CONSENT, type MobileStatus, type SyncNotice } from '../../../shared/mobile'

const SETUP_ERROR: Record<string, string> = {
  cancelled: 'Anmeldung bei Notion abgebrochen.',
  timeout: 'Die Anmeldung hat zu lange gedauert. Bitte erneut versuchen.',
  failed: 'Die Anmeldung bei Notion ist fehlgeschlagen. Bitte erneut versuchen.',
  'encryption-unavailable':
    'Die Anmeldung kann nicht sicher gespeichert werden, weil kein Schlüsselbund verfügbar ist.'
}

const FIELD = {
  title: 'Titel',
  due: 'Fälligkeit',
  assignee: 'Zuständigkeit',
  done: 'Erledigt'
} as const

const noticeText = (n: SyncNotice): string =>
  n.kind === 'invalid'
    ? `„${n.title || '(ohne Titel)'}“ wurde nicht übernommen: ${n.reason}.`
    : `„${n.title}“: ${FIELD[n.field]} wurde am Rechner („${n.desktop}“) und in Notion („${n.notion}“) geändert. Übernommen: ${n.kept === 'desktop' ? 'Rechner' : 'Notion'}.`

/** What the family does after setup; the full guide is docs/mobiler-zugriff.md. */
function NextSteps(): React.JSX.Element {
  return (
    <details className="panel p-4">
      <summary className="cursor-pointer font-medium">So geht es auf dem Handy weiter</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          In Notion die Seite „Family Brain – Aufgaben“ über „Teilen“ für den anderen Elternteil
          freigeben.
        </li>
        <li>
          In der Claude- oder ChatGPT-App unter Einstellungen → Connectors „Notion“ verbinden, für
          Termine auch „Google Calendar“.
        </li>
        <li>
          Fragen Sie dort z. B. „Was steht in Family Brain – Aufgaben für heute an?“.
          Schreibzugriffe jedes Mal bestätigen, nicht dauerhaft erlauben.
        </li>
      </ol>
      <p className="mt-2 text-sm text-muted-foreground">
        In Notion stehen alle offenen Aufgaben. Erledigte bleiben dort noch 14 Tage sichtbar, aber
        nur solche, die nach dem Einrichten erledigt wurden. Ältere erledigte Aufgaben finden Sie
        hier am Rechner unter „Aufgaben“ → „Erledigte anzeigen“.
      </p>
    </details>
  )
}

export function MobileAccessSection(): React.JSX.Element {
  const [status, setStatus] = useState<MobileStatus | null>(null)
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [stopping, setStopping] = useState(false)
  const [removeCopy, setRemoveCopy] = useState(true)
  const [loggingIn, setLoggingIn] = useState(false)
  // A login can wait in the browser for minutes; no state updates after the page was left.
  const mounted = useRef(true)

  const show = useCallback((s: MobileStatus) => void (mounted.current && setStatus(s)), [])
  const refresh = useCallback(async () => {
    try {
      show(await window.api.mobile.status())
    } catch {
      // The next focus or action tries again.
    }
  }, [show])
  useEffect(() => {
    mounted.current = true
    void refresh()
    const onFocus = (): void => void refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      mounted.current = false
      window.removeEventListener('focus', onFocus)
    }
  }, [refresh])

  const run = async (fn: () => Promise<MobileStatus | void>): Promise<void> => {
    setBusy(true)
    setMessage(null)
    try {
      const next = await fn()
      if (next) show(next)
      else await refresh()
    } catch {
      if (mounted.current) setMessage('Das hat nicht geklappt. Details stehen im Log.')
      await refresh()
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  const setup = (): Promise<void> =>
    run(async () => {
      setLoggingIn(true)
      try {
        const r = await window.api.mobile.setup()
        if (!r.ok && mounted.current) setMessage(SETUP_ERROR[r.reason] ?? SETUP_ERROR['failed']!)
      } finally {
        if (mounted.current) setLoggingIn(false)
      }
    })

  if (!status) return <p className="text-sm text-muted-foreground">Wird geladen …</p>
  // Also true when the settings page was left and reopened while the browser login is still open.
  const waiting = busy || status.settingUp

  if (status.state === 'off') {
    return (
      <div className="space-y-3 text-sm">
        <p>
          Aufgaben unterwegs in Claude oder ChatGPT sehen, anlegen und abhaken – auch wenn dieser
          Rechner aus ist. Dafür brauchen Sie ein Notion-Konto.
        </p>
        <ul className="list-disc space-y-1 pl-5" aria-label="Was übertragen wird">
          {MOBILE_CONSENT.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Checkbox
            id="mobile-consent"
            checked={agreed}
            onCheckedChange={(v) => setAgreed(v === true)}
          />
          <Label htmlFor="mobile-consent">Ich habe das gelesen und bin einverstanden</Label>
        </div>
        <Button disabled={!agreed || waiting} onClick={() => void setup()}>
          {waiting ? 'Warte auf Browser …' : 'Mobilen Zugriff einrichten'}
        </Button>
        {message && <p className="text-destructive">{message}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-3 text-sm">
      <p role="status">
        Mobiler Zugriff ist an. Letzter Abgleich:{' '}
        {status.running
          ? 'läuft gerade …'
          : status.lastSync
            ? new Date(status.lastSync).toLocaleString('de-DE', {
                dateStyle: 'medium',
                timeStyle: 'short'
              })
            : 'noch keiner'}
      </p>

      {status.problem === 'reauth' && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Die Verbindung zu Notion muss erneuert werden</AlertTitle>
          <AlertDescription>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              disabled={waiting}
              onClick={() => void setup()}
            >
              {loggingIn || status.settingUp ? 'Warte auf Browser …' : 'Neu anmelden'}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {status.problem === 'schema' && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>In Notion wurden Spalten der Aufgaben-Datenbank verändert</AlertTitle>
          <AlertDescription>
            Der Abgleich ist angehalten, damit keine Aufgaben verloren gehen.
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              disabled={waiting}
              onClick={() => void run(() => window.api.mobile.repair())}
            >
              Spalten wiederherstellen
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {status.problem === 'too-many' && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Zu viele Einträge in Notion</AlertTitle>
          <AlertDescription>
            Die Datenbank „Family Brain – Aufgaben“ hat mehr als 100 Einträge. Bitte löschen Sie
            dort erledigte oder doppelte Einträge; der Abgleich ist bis dahin angehalten.
          </AlertDescription>
        </Alert>
      )}
      {status.problem === 'format' && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Notion antwortet anders als erwartet</AlertTitle>
          <AlertDescription>
            Der Abgleich ist angehalten, damit nichts falsch übernommen wird. Ein Update von Family
            Brain behebt das meist.
          </AlertDescription>
        </Alert>
      )}
      {status.problem === 'unavailable' && (
        <p className="text-destructive">
          Notion ist gerade nicht erreichbar. Der nächste Versuch folgt automatisch.
        </p>
      )}

      {status.notices.length > 0 && (
        <div className="space-y-1">
          <p className="font-medium">Hinweise zum Abgleich</p>
          <ul className="list-disc space-y-1 pl-5" aria-label="Hinweise zum Abgleich">
            {status.notices.map((n, i) => (
              <li key={i}>{noticeText(n)}</li>
            ))}
          </ul>
          <Button
            variant="ghost"
            size="sm"
            disabled={waiting}
            onClick={() => void run(async () => void (await window.api.mobile.dismissNotices()))}
          >
            Hinweise ausblenden
          </Button>
        </div>
      )}

      <NextSteps />

      {!stopping ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={waiting}
            onClick={() => void run(() => window.api.mobile.syncNow())}
          >
            Jetzt abgleichen
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={waiting}
            onClick={() => {
              setRemoveCopy(true)
              setStopping(true)
            }}
          >
            Mobilen Zugriff beenden
          </Button>
        </div>
      ) : (
        <div className="space-y-2 panel p-4">
          <p>Ihre Aufgaben bleiben auf diesem Rechner erhalten.</p>
          <div className="flex items-center gap-2">
            <Checkbox
              id="mobile-remove"
              checked={removeCopy}
              onCheckedChange={(v) => setRemoveCopy(v === true)}
            />
            <Label htmlFor="mobile-remove">Kopie in Notion entfernen</Label>
          </div>
          {!removeCopy && (
            <p>
              Die Datenbank „Family Brain – Aufgaben“ bleibt in Ihrem Notion, bis Sie sie dort
              selbst löschen.
            </p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={waiting}
              onClick={() =>
                void run(async () => {
                  const r = await window.api.mobile.stop(removeCopy)
                  if (!mounted.current) return
                  setStopping(false)
                  setAgreed(false)
                  if (removeCopy && !r.copyRemoved)
                    setMessage(
                      'Notion war nicht erreichbar. Mobiler Zugriff ist beendet; bitte löschen Sie „Family Brain – Aufgaben“ in Notion selbst.'
                    )
                })
              }
            >
              Beenden
            </Button>
            <Button variant="ghost" size="sm" disabled={waiting} onClick={() => setStopping(false)}>
              Abbrechen
            </Button>
          </div>
        </div>
      )}
      {message && <p className="text-destructive">{message}</p>}
    </div>
  )
}
