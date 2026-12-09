import { Button } from '@renderer/components/ui/button'
import { Textarea } from '@renderer/components/ui/textarea'
import { useState } from 'react'
import type { ActionView } from '../../../shared/chat'
import { dayText, recurrenceText } from './task-format'
import type { EventDraft } from '../../../shared/calendar'

const eventWhen = (e: EventDraft): string => {
  if (e.allDay) return `${dayText(e.start)} (ganztägig)`
  const start = new Date(e.start).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
  return e.end ? `${start} – ${new Date(e.end).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : start
}

const STATUS_TEXT: Record<Exclude<ActionView['status'], 'pending'>, string> = {
  applied: 'Übernommen',
  'auto-applied': 'Automatisch übernommen',
  discarded: 'Verworfen'
}

export function ActionCard({ action, onChange }: { action: ActionView; onChange: (a: ActionView) => void }): React.JSX.Element {
  const [edited, setEdited] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function decide(run: () => Promise<ActionView>): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      onChange(await run())
      setEdited(null)
    } catch (e) {
      const text = String(e)
      setError(
        text.includes('changed since')
          ? 'Die Notiz wurde inzwischen geändert. Bitte die KI um einen neuen Vorschlag.'
          : text.includes('Google authorization expired')
            ? 'Die Verbindung zu Google muss erneuert werden. Bitte in den Einstellungen neu anmelden.'
            : 'Das hat nicht geklappt. Bitte erneut versuchen.'
      )
    } finally {
      setBusy(false)
    }
  }

  const pending = action.status === 'pending'
  const original = 'content' in action.payload ? action.payload.content : action.payload.title

  function confirm(): Promise<ActionView> {
    if (edited === null) return window.api.actions.confirm(action.id)
    return window.api.actions.confirm(
      action.id,
      action.kind === 'vault.create' || action.kind === 'vault.write' ? { target: action.payload.target, content: edited } : { ...action.payload, title: edited }
    )
  }

  return (
    <section aria-label="Vorschlag" className="space-y-3 rounded-lg border p-4">
      <p className="font-medium">{action.summary}</p>
      <p className="text-xs text-muted-foreground">
        {action.kind === 'calendar.create'
          ? `Neuer Termin im Google-Kalender · ${eventWhen(action.payload)}`
          : action.kind === 'task.create'
          ? ['Neue Aufgabe', dayText(action.payload.due), recurrenceText(action.payload.recurrence)].filter(Boolean).join(' · ')
          : action.kind === 'vault.create'
            ? `Neue Notiz „${action.payload.target}“`
            : `Notiz ${action.payload.target} ändern`}
      </p>
      {edited === null ? (
        <pre className="max-h-48 overflow-auto rounded bg-muted p-2 text-sm whitespace-pre-wrap">{original}</pre>
      ) : (
        <Textarea aria-label="Vorschlag bearbeiten" className="min-h-20 font-mono" value={edited} onChange={(e) => setEdited(e.target.value)} />
      )}
      {pending ? (
        <div className="flex gap-2">
          <Button disabled={busy || edited?.trim() === ''} onClick={() => void decide(confirm)}>
            Bestätigen
          </Button>
          {edited === null && (
            <Button variant="outline" disabled={busy} onClick={() => setEdited(original)}>
              Bearbeiten
            </Button>
          )}
          <Button variant="ghost" disabled={busy} onClick={() => void decide(() => window.api.actions.discard(action.id))}>
            Verwerfen
          </Button>
        </div>
      ) : (
        <p role="status" className="text-sm font-medium">
          {STATUS_TEXT[action.status]}
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  )
}
