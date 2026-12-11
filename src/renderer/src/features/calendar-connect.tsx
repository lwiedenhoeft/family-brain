import { Alert, AlertDescription, AlertTitle } from '@renderer/components/ui/alert'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Label } from '@renderer/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { useCallback, useEffect, useState } from 'react'
import type { CalendarInfo, CalendarStatus } from '../../../shared/calendar'
import type { Settings } from '../../../shared/settings'

const LOGIN_ERROR: Record<string, string> = {
  cancelled: 'Anmeldung abgebrochen.',
  timeout: 'Die Anmeldung hat zu lange gedauert. Bitte erneut versuchen.',
  failed: 'Die Anmeldung ist fehlgeschlagen. Bitte erneut versuchen.',
  'encryption-unavailable':
    'Die Anmeldung kann nicht sicher gespeichert werden, weil kein Schlüsselbund verfügbar ist.'
}

/** Login, account status and calendar choice; used in onboarding and settings. */
export function CalendarConnect({
  settings,
  onSettings,
  showChoice = true
}: {
  settings: Settings
  onSettings: (s: Settings) => void
  showChoice?: boolean
}): React.JSX.Element {
  const [status, setStatus] = useState<CalendarStatus | null>(null)
  const [calendars, setCalendars] = useState<CalendarInfo[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const s = await window.api.calendar.status()
    setStatus(s)
    if (s.state === 'connected' && showChoice) {
      const r = await window.api.calendar.list()
      if (r.ok) setCalendars(r.value)
      else if (r.reason === 'reauth') setStatus(await window.api.calendar.status())
    }
  }, [showChoice])

  useEffect(() => void refresh(), [refresh])

  async function login(): Promise<void> {
    setBusy(true)
    setMessage(null)
    try {
      const r = await window.api.calendar.login()
      if (!r.ok) setMessage(LOGIN_ERROR[r.reason] ?? LOGIN_ERROR['failed']!)
    } catch {
      setMessage(LOGIN_ERROR['failed']!)
    } finally {
      setBusy(false)
    }
    await refresh()
  }

  const toggle = async (id: string, on: boolean): Promise<void> => {
    const visible = on
      ? [...new Set([...settings.calendars.visible, id])]
      : settings.calendars.visible.filter((v) => v !== id)
    onSettings(await window.api.settings.update({ calendars: { ...settings.calendars, visible } }))
  }

  if (!status) return <p className="text-sm text-muted-foreground">Wird geladen …</p>
  if (status.state === 'unconfigured') {
    return (
      <p className="text-sm text-muted-foreground">
        Diese Version der App ist nicht für Google eingerichtet.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {status.state === 'disconnected' && (
        <>
          <p role="status">Nicht verbunden</p>
          <p className="text-sm">
            Die Anmeldung öffnet sich im Browser. Google zeigt eventuell den Hinweis „Google hat
            diese App nicht überprüft“ – das ist bei Family Brain erwartet; wählen Sie „Erweitert“
            und „Weiter“.
          </p>
          <Button onClick={login} disabled={busy}>
            {busy ? 'Warte auf Browser …' : 'Mit Google anmelden'}
          </Button>
        </>
      )}
      {status.state === 'reauth' && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Die Verbindung zu Google muss erneuert werden</AlertTitle>
          <AlertDescription>
            <Button variant="outline" size="sm" className="mt-2" onClick={login} disabled={busy}>
              Neu anmelden
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {(status.state === 'connected' || status.state === 'reauth') && (
        <div className="flex items-center gap-3">
          <p role="status">Verbunden mit {status.email}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await window.api.calendar.disconnect()
              setCalendars([])
              onSettings(await window.api.settings.get())
              await refresh()
            }}
          >
            Verbindung trennen
          </Button>
        </div>
      )}
      {message && <p className="text-sm text-destructive">{message}</p>}
      {status.state === 'connected' && showChoice && calendars.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium">Angezeigte Kalender</p>
          {calendars.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <Checkbox
                id={`cal-${c.id}`}
                checked={
                  settings.calendars.visible.includes(c.id) ||
                  (c.primary && settings.calendars.visible.includes('primary'))
                }
                onCheckedChange={(v) => void toggle(c.primary ? 'primary' : c.id, v === true)}
              />
              <Label htmlFor={`cal-${c.id}`}>{c.name}</Label>
            </div>
          ))}
          <div className="space-y-1">
            <Label htmlFor="cal-write">Neue Termine eintragen in</Label>
            <Select
              value={settings.calendars.writeTo ?? 'primary'}
              onValueChange={async (v) =>
                onSettings(
                  await window.api.settings.update({
                    calendars: { ...settings.calendars, writeTo: v }
                  })
                )
              }
            >
              <SelectTrigger id="cal-write" className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {calendars
                  .filter((c) => c.writable)
                  .map((c) => (
                    <SelectItem key={c.id} value={c.primary ? 'primary' : c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  )
}
