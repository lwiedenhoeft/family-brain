import { Button } from '@renderer/components/ui/button'
import { useConfirm } from '@renderer/components/use-confirm'
import { useEffect, useState } from 'react'
import type { BackupStatus, UpdateStatus } from '../../../shared/backup'

const RESULT_TEXT = {
  cancelled: '',
  invalid: 'Diese Datei ist kein gültiges Family-Brain-Backup.',
  failed: 'Das hat nicht geklappt. Details stehen im Log.'
}

export function BackupSection(): React.JSX.Element {
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [update, setUpdate] = useState<UpdateStatus | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const { dialog, ask } = useConfirm()
  // Backup and restore can take a while; a second click would start a second run.
  const run = async (fn: () => Promise<void>): Promise<void> => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void window.api.backup.status().then(setStatus)
    void window.api.support.updateStatus().then(setUpdate)
  }, [])

  return (
    <div className="space-y-4">
      {dialog}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const r = await window.api.backup.create()
              setMessage(r.ok ? `Backup gespeichert: ${r.path}` : RESULT_TEXT[r.reason])
            })
          }
        >
          Backup erstellen
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            const ok = await ask({
              title: 'Backup laden?',
              description:
                'Der aktuelle Stand wird vorher gesichert, danach startet Family Brain neu.',
              confirmLabel: 'Backup laden'
            })
            if (!ok) return
            void run(async () => {
              const r = await window.api.backup.restore()
              setMessage(
                r.ok ? 'Backup wird eingespielt, Family Brain startet neu …' : RESULT_TEXT[r.reason]
              )
            })
          }}
        >
          Backup laden
        </Button>
      </div>
      {message && <p role="status">{message}</p>}

      <div className="space-y-1 text-sm">
        <p className="font-medium">Automatisches Wochen-Backup</p>
        <p>
          {status?.folder
            ? `Ordner: ${status.folder}`
            : 'Aus – wählen Sie einen Ordner, z. B. auf einer externen Festplatte.'}
        </p>
        {status?.folder && (
          <p>
            Letztes Backup:{' '}
            {status.lastAuto ? new Date(status.lastAuto).toLocaleString('de-DE') : 'noch keins'}
          </p>
        )}
        {status?.folder && !status.folderReachable && (
          <p className="text-destructive">
            Backup-Ordner nicht erreichbar (Festplatte angeschlossen?).
          </p>
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => void run(async () => setStatus(await window.api.backup.chooseFolder()))}
        >
          Ordner wählen
        </Button>
      </div>

      <div className="space-y-1 text-sm">
        <p className="font-medium">Version und Hilfe</p>
        {update && <p>Version {update.version}</p>}
        {update?.ready && <p>Update auf {update.ready} wird beim Beenden installiert.</p>}
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await window.api.support.copyLog()
            setMessage('Log kopiert. Sie können es jetzt z. B. in eine E-Mail einfügen.')
          }}
        >
          Log kopieren
        </Button>
      </div>
    </div>
  )
}
