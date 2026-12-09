import { Alert, AlertDescription, AlertTitle } from '@renderer/components/ui/alert'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Label } from '@renderer/components/ui/label'
import { useCallback, useEffect, useState } from 'react'
import { MOBILE_CONSENT, type MobileStatus, type SyncNotice } from '../../../shared/mobile'

const SETUP_ERROR: Record<string, string> = {
  cancelled: 'Anmeldung bei Notion abgebrochen.',
  timeout: 'Die Anmeldung hat zu lange gedauert. Bitte erneut versuchen.',
  failed: 'Die Anmeldung bei Notion ist fehlgeschlagen. Bitte erneut versuchen.',
  'encryption-unavailable': 'Die Anmeldung kann nicht sicher gespeichert werden, weil kein Schlüsselbund verfügbar ist.'
}

const FIELD = { title: 'Titel', due: 'Fälligkeit', assignee: 'Zuständigkeit', done: 'Erledigt' } as const

const noticeText = (n: SyncNotice): string =>
  n.kind === 'invalid'
    ? `„${n.title || '(ohne Titel)'}“ wurde nicht übernommen: ${n.reason}.`
    : `„${n.title}“: ${FIELD[n.field]} wurde am Rechner („${n.desktop}“) und in Notion („${n.notion}“) geändert. Übernommen: ${n.kept === 'desktop' ? 'Rechner' : 'Notion'}.`

export function MobileAccessSection(): React.JSX.Element {
  const [status, setStatus] = useState<MobileStatus | null>(null)
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [stopping, setStopping] = useState(false)
  const [removeCopy, setRemoveCopy] = useState(true)

  const refresh = useCallback(async () => setStatus(await window.api.mobile.status()), [])
  useEffect(() => {
    void refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  const run = async (fn: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setMessage(null)
    try {
      await fn()
    } catch {
      setMessage('Das hat nicht geklappt. Details stehen im Log.')
    } finally {
      setBusy(false)
      await refresh()
    }
  }

  const setup = (): Promise<void> =>
    run(async () => {
      const r = await window.api.mobile.setup()
      if (!r.ok) setMessage(SETUP_ERROR[r.reason] ?? SETUP_ERROR['failed']!)
    })

  if (!status) return <p className="text-sm text-muted-foreground">Wird geladen …</p>

  if (status.state === 'off') {
    return (
      <div className="space-y-3 text-sm">
        <p>Aufgaben unterwegs in Claude oder ChatGPT sehen, anlegen und abhaken – auch wenn dieser Rechner aus ist. Dafür brauchen Sie ein Notion-Konto.</p>
        <ul className="list-disc space-y-1 pl-5" aria-label="Was übertragen wird">
          {MOBILE_CONSENT.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Checkbox id="mobile-consent" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
          <Label htmlFor="mobile-consent">Ich habe das gelesen und bin einverstanden</Label>
        </div>
        <Button disabled={!agreed || busy} onClick={() => void setup()}>
          {busy ? 'Warte auf Browser …' : 'Mobilen Zugriff einrichten'}
        </Button>
        {message && <p className="text-destructive">{message}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-3 text-sm">
      <p role="status">
        Mobiler Zugriff ist an. Letzter Abgleich:{' '}
        {status.running ? 'läuft gerade …' : status.lastSync ? new Date(status.lastSync).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : 'noch keiner'}
      </p>

      {status.problem === 'reauth' && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Die Verbindung zu Notion muss erneuert werden</AlertTitle>
          <AlertDescription>
            <Button variant="outline" size="sm" className="mt-2" disabled={busy} onClick={() => void setup()}>
              Neu anmelden
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {status.problem === 'schema' && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>In Notion wurden Spalten der Aufgaben-Datenbank verändert</AlertTitle>
          <AlertDescription>
            Der Abgleich ist angehalten, damit keine Aufgaben verloren gehen.
            <Button variant="outline" size="sm" className="mt-2" disabled={busy} onClick={() => void run(async () => void (await window.api.mobile.repair()))}>
              Spalten wiederherstellen
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {status.problem === 'unavailable' && <p className="text-destructive">Notion ist gerade nicht erreichbar. Der nächste Versuch folgt automatisch.</p>}

      {status.notices.length > 0 && (
        <div className="space-y-1">
          <p className="font-medium">Hinweise zum letzten Abgleich</p>
          <ul className="list-disc space-y-1 pl-5" aria-label="Hinweise zum Abgleich">
            {status.notices.map((n, i) => (
              <li key={i}>{noticeText(n)}</li>
            ))}
          </ul>
        </div>
      )}

      {!stopping ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void run(async () => void (await window.api.mobile.syncNow()))}>
            Jetzt abgleichen
          </Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => setStopping(true)}>
            Mobilen Zugriff beenden
          </Button>
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border p-3">
          <p>Ihre Aufgaben bleiben auf diesem Rechner erhalten.</p>
          <div className="flex items-center gap-2">
            <Checkbox id="mobile-remove" checked={removeCopy} onCheckedChange={(v) => setRemoveCopy(v === true)} />
            <Label htmlFor="mobile-remove">Kopie in Notion entfernen</Label>
          </div>
          {!removeCopy && <p>Die Datenbank „Family Brain – Aufgaben“ bleibt in Ihrem Notion, bis Sie sie dort selbst löschen.</p>}
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await window.api.mobile.stop(removeCopy)
                  setStopping(false)
                  setAgreed(false)
                })
              }
            >
              Beenden
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => setStopping(false)}>
              Abbrechen
            </Button>
          </div>
        </div>
      )}
      {message && <p className="text-destructive">{message}</p>}
    </div>
  )
}
