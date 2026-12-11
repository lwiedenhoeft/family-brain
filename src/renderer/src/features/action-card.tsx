import { Badge } from '@renderer/components/ui/badge'
import { Button } from '@renderer/components/ui/button'
import { Textarea } from '@renderer/components/ui/textarea'
import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import Markdown from 'react-markdown'
import type { ActionView } from '../../../shared/chat'
import { dayText, recurrenceText } from './task-format'
import { confirmErrorText } from './action-errors'
import type { EventDraft } from '../../../shared/calendar'

const eventWhen = (e: EventDraft): string => {
  if (e.allDay) return `${dayText(e.start)} (ganztägig)`
  const start = new Date(e.start).toLocaleString('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
  return e.end
    ? `${start} – ${new Date(e.end).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`
    : start
}

const STATUS_TEXT: Record<Exclude<ActionView['status'], 'pending'>, string> = {
  applied: 'Übernommen',
  'auto-applied': 'Automatisch übernommen',
  discarded: 'Verworfen'
}

export function ActionCard({
  action,
  onChange,
  bulkError,
  onEditingChange
}: {
  action: ActionView
  onChange: (a: ActionView) => void
  /** Why this card failed in "Alle bestätigen"; it stays open for a look of its own. */
  bulkError?: string
  /** The bundle bar waits while a card is open for editing, so an edit is never confirmed unseen. */
  onEditingChange?: (editing: boolean) => void
}): React.JSX.Element {
  const [edited, setEditedState] = useState<string | null>(null)
  const setEdited = (value: string | null): void => {
    setEditedState(value)
    onEditingChange?.(value !== null)
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function decide(run: () => Promise<ActionView>): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      onChange(await run())
      setEdited(null)
    } catch (e) {
      setError(confirmErrorText(String(e)))
    } finally {
      setBusy(false)
    }
  }

  const pending = action.status === 'pending'
  const outbound = action.kind === 'calendar.create'
  const isNote = action.kind === 'vault.create' || action.kind === 'vault.write'
  const original = 'content' in action.payload ? action.payload.content : action.payload.title

  function confirm(): Promise<ActionView> {
    if (edited === null) return window.api.actions.confirm(action.id)
    return window.api.actions.confirm(
      action.id,
      action.kind === 'vault.create' || action.kind === 'vault.write'
        ? { target: action.payload.target, content: edited }
        : { ...action.payload, title: edited }
    )
  }

  return (
    <section aria-label="Vorschlag" className="space-y-3 panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-medium">{action.summary}</p>
        {/* Why this card asks even with auto-approve on: the invariant made visible. */}
        {pending && (outbound || action.external) && (
          <div className="flex flex-wrap gap-1.5">
            {/* Both reasons when both hold: an outbound write from a photo deserves a double look. */}
            {outbound && (
              <Badge variant="warning">
                <ShieldAlert />
                Wirkt nach außen – Bestätigung nötig
              </Badge>
            )}
            {action.external && (
              <Badge variant="warning">
                <ShieldAlert />
                Aus externem Inhalt – Bestätigung nötig
              </Badge>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {action.kind === 'calendar.create'
          ? `Neuer Termin im Google-Kalender · ${eventWhen(action.payload)}`
          : action.kind === 'task.create'
            ? [
                'Neue Aufgabe',
                dayText(action.payload.due),
                recurrenceText(action.payload.recurrence)
              ]
                .filter(Boolean)
                .join(' · ')
            : action.kind === 'vault.create'
              ? `Neue Notiz „${action.payload.target}“`
              : `Notiz ${action.payload.target} ändern`}
      </p>
      {!pending || edited === null ? (
        <div className="max-h-64 overflow-auto rounded-lg bg-muted/60 px-3 py-2">
          {isNote ? (
            // Headings one level down, so the note never outranks the page title.
            <div className="note-prose">
              <Markdown components={{ h1: 'h3', h2: 'h4' }}>{original}</Markdown>
            </div>
          ) : (
            <p className="text-sm whitespace-pre-wrap">{original}</p>
          )}
        </div>
      ) : (
        <Textarea
          aria-label="Vorschlag bearbeiten"
          className="min-h-28"
          value={edited}
          onChange={(e) => setEdited(e.target.value)}
        />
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
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => void decide(() => window.api.actions.discard(action.id))}
          >
            Verwerfen
          </Button>
        </div>
      ) : (
        <Badge role="status" variant={action.status === 'discarded' ? 'secondary' : 'success'}>
          {STATUS_TEXT[action.status]}
        </Badge>
      )}
      {(error ?? (pending && bulkError)) && (
        <p className="text-sm text-destructive">{error ?? bulkError}</p>
      )}
    </section>
  )
}
