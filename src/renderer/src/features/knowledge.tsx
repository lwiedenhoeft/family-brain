import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Textarea } from '@renderer/components/ui/textarea'
import { History, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import Markdown, { type Components } from 'react-markdown'
import type { NoteSummary, SearchHit } from '../../../shared/vault'

// The page title is the only h1; note headings sit one level below it.
const SHIFTED_HEADINGS: Components = { h1: 'h2', h2: 'h3', h3: 'h4', h4: 'h5', h5: 'h6' }

function Snippet({ text }: { text: string }): React.JSX.Element {
  // Matches arrive wrapped in [ ]; render them bold without ever interpreting HTML.
  return (
    <>
      {text.split(/(\[[^\]]*\])/).map((part, i) =>
        part.startsWith('[') ? <strong key={i}>{part.slice(1, -1)}</strong> : <span key={i}>{part}</span>
      )}
    </>
  )
}

export function KnowledgePage(): React.JSX.Element {
  const [notes, setNotes] = useState<NoteSummary[]>([])
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [content, setContent] = useState('')
  const [draft, setDraft] = useState<string | null>(null)
  const [hasHistory, setHasHistory] = useState(false)
  const [newTitle, setNewTitle] = useState('')

  const refresh = useCallback(async () => setNotes(await window.api.vault.list()), [])

  const open = useCallback(async (id: string) => {
    setSelected(id)
    setDraft(null)
    setContent(await window.api.vault.read(id))
    setHasHistory(await window.api.vault.hasHistory(id))
  }, [])

  useEffect(() => {
    void refresh().then(() => open('familienkompass.md'))
  }, [refresh, open])

  useEffect(() => {
    if (!query.trim()) return setHits(null)
    void window.api.vault.search(query).then(setHits)
  }, [query, notes])

  async function create(): Promise<void> {
    if (!newTitle.trim()) return
    const id = await window.api.vault.create(newTitle)
    setNewTitle('')
    await refresh()
    await open(id)
    setDraft(await window.api.vault.read(id))
  }

  async function save(): Promise<void> {
    if (!selected || draft === null) return
    await window.api.vault.write(selected, draft)
    await refresh()
    await open(selected)
  }

  async function remove(): Promise<void> {
    if (!selected || !window.confirm('Diese Notiz löschen? Die letzte Fassung bleibt in der Historie erhalten.')) return
    await window.api.vault.delete(selected)
    await refresh()
    await open('familienkompass.md')
  }

  async function restore(): Promise<void> {
    if (!selected) return
    await window.api.vault.restorePrevious(selected)
    await refresh()
    await open(selected)
  }

  return (
    <div className="flex h-full gap-6">
      <aside className="flex w-72 shrink-0 flex-col gap-3">
        <Input type="search" aria-label="Wissen durchsuchen" placeholder="Suchen …" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul className="flex-1 space-y-1 overflow-auto" aria-label={hits ? 'Suchergebnisse' : 'Notizen'}>
          {(hits ?? notes).map((n) => (
            <li key={n.id}>
              <button
                className={`w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent ${n.id === selected ? 'bg-secondary' : ''}`}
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
          {hits?.length === 0 && <li className="px-3 text-sm text-muted-foreground">Keine Treffer.</li>}
        </ul>
        <div className="flex gap-2">
          <Input aria-label="Titel der neuen Notiz" placeholder="Neue Notiz …" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          <Button size="icon" aria-label="Notiz anlegen" onClick={create} disabled={!newTitle.trim()}>
            <Plus />
          </Button>
        </div>
      </aside>

      {selected && (
        <article className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex gap-2">
            {draft === null ? (
              <Button variant="outline" onClick={() => setDraft(content)}>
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
            {hasHistory && draft === null && (
              <Button variant="outline" onClick={restore}>
                <History /> Vorherige Version wiederherstellen
              </Button>
            )}
            {selected !== 'familienkompass.md' && draft === null && (
              <Button variant="ghost" onClick={remove} aria-label="Notiz löschen">
                <Trash2 />
              </Button>
            )}
          </div>
          {draft === null ? (
            <div className="prose-sm max-w-none space-y-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5" data-testid="note-view">
              <Markdown components={SHIFTED_HEADINGS}>{content}</Markdown>
            </div>
          ) : (
            <Textarea aria-label="Notiztext" className="min-h-96 flex-1 font-mono" value={draft} onChange={(e) => setDraft(e.target.value)} />
          )}
        </article>
      )}
    </div>
  )
}
