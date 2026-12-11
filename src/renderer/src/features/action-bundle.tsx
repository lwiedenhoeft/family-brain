import { Badge } from '@renderer/components/ui/badge'
import { Button } from '@renderer/components/ui/button'
import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import type { ActionView, BulkConfirmResult } from '../../../shared/chat'

const NOUNS: Record<ActionView['kind'], [string, string]> = {
  'task.create': ['Aufgabe', 'Aufgaben'],
  'calendar.create': ['Termin', 'Termine'],
  'vault.create': ['Notiz', 'Notizen'],
  'vault.write': ['Notiz', 'Notizen']
}

function summary(actions: ActionView[]): string {
  const counts = new Map<string, [number, [string, string]]>()
  for (const a of actions) {
    const [one] = NOUNS[a.kind]
    counts.set(one, [(counts.get(one)?.[0] ?? 0) + 1, NOUNS[a.kind]])
  }
  return [...counts.values()].map(([n, [one, many]]) => `${n} ${n === 1 ? one : many}`).join(', ')
}

/** "Alle N bestätigen" above two or more open cards of one answer; each card stays editable on its own. */
export function ActionBundle({
  pending,
  editing,
  onResults,
  onChange
}: {
  pending: ActionView[]
  /** A card is open for editing: confirming everything now would skip that edit. */
  editing: boolean
  onResults: (results: BulkConfirmResult[]) => void
  onChange: (a: ActionView) => void
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const outbound = pending.some((a) => a.kind === 'calendar.create')
  const external = pending.some((a) => a.external)

  async function run(work: () => Promise<void>): Promise<void> {
    setBusy(true)
    try {
      await work()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      aria-label="Alle Vorschläge"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-accent/60 px-5 py-3"
    >
      <div className="space-y-1.5">
        <p className="font-medium">
          {pending.length} offene Vorschläge: {summary(pending)}
        </p>
        {(outbound || external) && (
          <div className="flex flex-wrap gap-1.5">
            {outbound && (
              <Badge variant="warning">
                <ShieldAlert />
                Wirkt nach außen
              </Badge>
            )}
            {external && (
              <Badge variant="warning">
                <ShieldAlert />
                Aus externem Inhalt
              </Badge>
            )}
          </div>
        )}
        {editing && (
          <p className="text-xs text-muted-foreground">Erst die Bearbeitung abschließen.</p>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          disabled={busy || editing}
          onClick={() =>
            void run(async () =>
              onResults(await window.api.actions.confirmAll(pending.map((a) => a.id)))
            )
          }
        >
          Alle {pending.length} bestätigen
        </Button>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              for (const a of pending) onChange(await window.api.actions.discard(a.id))
            })
          }
        >
          Alle verwerfen
        </Button>
      </div>
    </section>
  )
}
