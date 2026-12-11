import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { Switch } from '@renderer/components/ui/switch'
import { useConfirm } from '@renderer/components/use-confirm'
import { RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FeedResult, FeedView } from '../../../shared/calendar'

type Problem = Exclude<FeedResult, { ok: true }>['reason']

const PROBLEM_TEXT: Record<Problem, string> = {
  'invalid-url':
    'Bitte eine Adresse mit https:// eingeben. Zugangsdaten gehören in die Felder darunter, nicht in die Adresse.',
  'blocked-address':
    'Adressen aus dem Heimnetz oder vom eigenen Rechner können nicht abonniert werden.',
  unreachable: 'Der Kalender war nicht erreichbar. Bitte die Adresse prüfen.',
  'too-large': 'Der Kalender ist größer als 5 MB.',
  auth: 'Der Anbieter verlangt eine Anmeldung. Bitte Benutzername und Passwort prüfen.',
  'not-ics': 'Unter der Adresse liegt kein Kalender (.ics).',
  'invalid-name': 'Bitte einen Namen mit höchstens 60 Zeichen angeben.',
  'encryption-unavailable':
    'Zugangsdaten können auf diesem Rechner nicht sicher gespeichert werden.'
}

const when = (iso: string): string =>
  new Date(iso).toLocaleString('de-DE', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

function FeedItem({
  feed,
  onChange,
  onRemove
}: {
  feed: FeedView
  onChange: (f: FeedView) => void
  onRemove: () => Promise<void>
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">
          {feed.name} <span className="font-normal text-muted-foreground">· {feed.host}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {feed.lastError
            ? `${PROBLEM_TEXT[feed.lastError]} ${feed.lastSuccessAt ? `Angezeigt wird der Stand vom ${when(feed.lastSuccessAt)}.` : ''}`
            : feed.lastSuccessAt
              ? `Zuletzt abgerufen ${when(feed.lastSuccessAt)}`
              : 'Noch nicht abgerufen'}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <Switch
          aria-label={`${feed.name} anzeigen`}
          checked={feed.enabled}
          onCheckedChange={async (enabled) =>
            onChange(await window.api.feeds.update(feed.id, { enabled }))
          }
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label={`${feed.name} aktualisieren`}
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              const fresh = await window.api.feeds.refresh(feed.id)
              if (fresh) onChange(fresh)
            } finally {
              setBusy(false)
            }
          }}
        >
          <RefreshCw className={busy ? 'animate-spin' : undefined} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`${feed.name} entfernen`}
          onClick={() => void onRemove()}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  )
}

/** Read-only .ics subscriptions (bin collection, school, club); only the host is ever shown back. */
export function CalendarFeeds(): React.JSX.Element {
  const [feeds, setFeeds] = useState<FeedView[]>([])
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const { dialog, ask } = useConfirm()

  useEffect(() => void window.api.feeds.list().then(setFeeds), [])

  async function subscribe(): Promise<void> {
    setBusy(true)
    setProblem(null)
    try {
      const r = await window.api.feeds.add({
        name,
        url,
        ...(user || pass ? { auth: { user, pass } } : {})
      })
      if (!r.ok) return setProblem(r.reason)
      setFeeds((all) => [...all, r.feed])
      setName('')
      setUrl('')
      setUser('')
      setPass('')
    } finally {
      setBusy(false)
    }
  }

  const replace = (f: FeedView): void => setFeeds((all) => all.map((x) => (x.id === f.id ? f : x)))

  return (
    <div className="space-y-4">
      {dialog}
      <p className="text-sm text-muted-foreground">
        Müllabfuhr, Schule oder Verein bieten oft einen Kalender zum Abonnieren an. Family Brain
        liest ihn nur, etwa stündlich direkt beim Anbieter.
      </p>
      {feeds.length > 0 && (
        <ul className="space-y-2" aria-label="Kalender-Abos">
          {feeds.map((f) => (
            <FeedItem
              key={f.id}
              feed={f}
              onChange={replace}
              onRemove={async () => {
                const ok = await ask({
                  title: `„${f.name}“ entfernen?`,
                  description: 'Die gespeicherten Termine und Zugangsdaten werden gelöscht.',
                  confirmLabel: 'Entfernen',
                  destructive: true
                })
                if (!ok) return
                await window.api.feeds.remove(f.id)
                setFeeds((all) => all.filter((x) => x.id !== f.id))
              }}
            />
          ))}
        </ul>
      )}
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          void subscribe()
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="feed-name">Name des Kalenders</Label>
          <Input
            id="feed-name"
            placeholder="z. B. Müllkalender"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="feed-url">Adresse (https://…)</Label>
          <Input
            id="feed-url"
            type="url"
            inputMode="url"
            placeholder="https://…/kalender.ics"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
        <details className="sm:col-span-2">
          <summary className="cursor-pointer text-sm text-muted-foreground">
            Zugangsdaten (nur für geschützte Kalender)
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="feed-user">Benutzername</Label>
              <Input
                id="feed-user"
                autoComplete="off"
                value={user}
                onChange={(e) => setUser(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="feed-pass">Passwort</Label>
              <Input
                id="feed-pass"
                type="password"
                autoComplete="off"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
              />
            </div>
          </div>
        </details>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={busy || !name.trim() || !url.trim()}>
            Abonnieren
          </Button>
          {busy && <span className="text-sm text-muted-foreground">Wird abgerufen …</span>}
        </div>
        {problem && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {PROBLEM_TEXT[problem]}
          </p>
        )}
      </form>
    </div>
  )
}
