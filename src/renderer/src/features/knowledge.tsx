import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Textarea } from '@renderer/components/ui/textarea'
import { DISCARD_PROMPT } from '@renderer/components/discard-prompt'
import { useConfirm } from '@renderer/components/use-confirm'
import { cn } from '@renderer/lib/utils'
import { History, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import Markdown, { type Components } from 'react-markdown'
import type { NoteSummary, SearchHit } from '../../../shared/vault'

// The page title is the only h1; note headings sit one level below it.
const SHIFTED_HEADINGS: Components = { h1: 'h2', h2: 'h3', h3: 'h4', h4: 'h5', h5: 'h6' }

function Snippet({ text }: { text: string }): React.JSX.Element {
  // Matches arrive wrapped in [ ]; render them bold without ever interpreting HTML.
  return (
    <>
      {text
        .split(/(\[[^\]]*\])/)
        .map((part, i) =>
          part.startsWith('[') ? (
            <strong key={i}>{part.slice(1, -1)}</strong>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
    </>
  )
}

/** `onDirtyChange` lets the app ask before navigating away from an unsaved draft. */
export function KnowledgePage({
  onDirtyChange
}: {
  onDirtyChange?: (dirty: boolean) => void
}): React.JSX.Element {
  const [notes, setNotes] = useState<NoteSummary[]>([])
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  // Selection and content change together, only once the note has loaded.
  const [current, setCurrent] = useState<{
    id: string
    content: string
    hasHistory: boolean
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const openSeq = useRef(0)
  const { dialog, ask } = useConfirm()

  const selected = current?.id ?? null
  const content = current?.content ?? ''
  const dirty = draft !== null && draft !== content

  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])

  const refresh = useCallback(async () => setNotes(await window.api.vault.list()), [])

  const load = useCallback(async (id: string) => {
    const seq = ++openSeq.current
    setLoading(true)
    try {
      const [text, history] = await Promise.all([
        window.api.vault.read(id),
        window.api.vault.hasHistory(id)
      ])
      if (seq !== openSeq.current) return
      setCurrent({ id, content: text, hasHistory: history })
      setDraft(null)
    } finally {
      if (seq === openSeq.current) setLoading(false)
    }
  }, [])

  const open = async (id: string): Promise<void> => {
    if (id === selected && draft !== null) return
    if (dirty && !(await ask(DISCARD_PROMPT))) return
    void load(id)
  }

  useEffect(() => {
    void refresh().then(() => load('familienkompass.md'))
  }, [refresh, load])

  useEffect(() => {
    if (!query.trim()) {
      setHits(null)
      return
    }
    let stale = false
    void window.api.vault.search(query).then((r) => !stale && setHits(r))
    return () => {
      stale = true
    }
  }, [query, notes])

  async function create(): Promise<void> {
    if (!newTitle.trim()) return
    if (dirty && !(await ask(DISCARD_PROMPT))) return
    const id = await window.api.vault.create(newTitle)
    setNewTitle('')
    await refresh()
    await load(id)
    setDraft(await window.api.vault.read(id))
  }

  async function save(): Promise<void> {
    if (!selected || draft === null) return
    await window.api.vault.write(selected, draft)
    await refresh()
    await load(selected)
  }

  async function remove(): Promise<void> {
    if (!selected) return
    const ok = await ask({
      title: 'Diese Notiz löschen?',
      description: 'Die letzte Fassung bleibt in der Historie erhalten.',
      confirmLabel: 'Löschen',
      destructive: true
    })
    if (!ok) return
    await window.api.vault.delete(selected)
    await refresh()
    await load('familienkompass.md')
  }

  async function restore(): Promise<void> {
    if (!selected) return
    await window.api.vault.restorePrevious(selected)
    await refresh()
    await load(selected)
  }

  return (
    <div className="flex min-h-0 flex-1 gap-6">
      {dialog}
      <aside className="flex w-72 shrink-0 flex-col gap-3 panel p-3">
        <Input
          type="search"
          aria-label="Wissen durchsuchen"
          placeholder="Suchen …"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ul
          className="flex-1 space-y-1 overflow-auto"
          aria-label={hits ? 'Suchergebnisse' : 'Notizen'}
        >
          {(hits ?? notes).map((n) => (
            <li key={n.id}>
              <button
                className={cn(
                  'w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-muted',
                  n.id === selected && 'bg-accent text-primary hover:bg-accent'
                )}
                aria-current={n.id === selected ? 'true' : undefined}
                onClick={() => void open(n.id)}
              >
                <div className="font-medium">{n.title}</div>
                {'snippet' in n && (
                  <div className="text-xs text-muted-foreground">
                    <Snippet text={n.snippet} />
                  </div>
                )}
              </button>
            </li>
          ))}
          {hits?.length === 0 && (
            <li className="px-3 text-sm text-muted-foreground">Keine Treffer.</li>
          )}
        </ul>
        <div className="flex gap-2">
          <Input
            aria-label="Titel der neuen Notiz"
            placeholder="Neue Notiz …"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <Button
            size="icon"
            aria-label="Notiz anlegen"
            onClick={create}
            disabled={!newTitle.trim()}
          >
            <Plus />
          </Button>
        </div>
      </aside>

      {selected && (
        <article className="flex min-w-0 flex-1 flex-col gap-4 panel p-6">
          <div className="flex gap-2">
            {draft === null ? (
              <Button variant="outline" onClick={() => setDraft(content)} disabled={loading}>
                <Pencil /> Bearbeiten
              </Button>
            ) : (
              <>
                <Button onClick={save}>Speichern</Button>
                <Button variant="outline" onClick={() => setDraft(null)}>
                  Abbrechen
                </Button>
              </>
            )}
            {current?.hasHistory && draft === null && (
              <Button variant="outline" onClick={restore} disabled={loading}>
                <History /> Vorherige Version wiederherstellen
              </Button>
            )}
            {selected !== 'familienkompass.md' && draft === null && (
              <Button
                variant="ghost"
                onClick={remove}
                aria-label="Notiz löschen"
                disabled={loading}
              >
                <Trash2 />
              </Button>
            )}
          </div>
          {draft === null ? (
            <div className="note-prose max-w-prose" data-testid="note-view">
              <Markdown components={SHIFTED_HEADINGS}>{content}</Markdown>
            </div>
          ) : (
            <Textarea
              aria-label="Notiztext"
              className="min-h-96 flex-1 font-mono"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          )}
        </article>
      )}
    </div>
  )
}
