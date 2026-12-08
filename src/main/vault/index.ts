import type Database from 'better-sqlite3'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { NoteSummary, SearchHit, WriteSource } from '../../shared/vault'
import { assertNoSymlink, COMPASS_ID, noteIdFor, safeNotePath } from './paths'

export const KEEP_VERSIONS = 20

const COMPASS_TEMPLATE = `# Familienkompass

Hier steht, was eure Familie ausmacht: Werte, Wochenrhythmus, Zuständigkeiten, Essensvorlieben, Allergien und No-Gos.
`

export function titleOf(content: string, fallback: string): string {
  const heading = content.match(/^#\s+(.+)$/m)
  return heading?.[1]?.trim() || fallback
}

const historyPrefix = (id: string): string => `${id.replace(/\//g, '__')}.`

export function createVault(root: string, sqlite: Database.Database) {
  const historyDir = join(root, '.history')
  mkdirSync(join(root, 'wissen'), { recursive: true })
  mkdirSync(historyDir, { recursive: true })
  assertNoSymlink(root, join(root, 'wissen'))
  assertNoSymlink(root, historyDir)
  if (!existsSync(join(root, COMPASS_ID))) writeFileSync(join(root, COMPASS_ID), COMPASS_TEMPLATE)

  const ids = (): string[] => [
    COMPASS_ID,
    ...readdirSync(join(root, 'wissen'), { withFileTypes: true })
      .filter((e) => e.isFile() && /^[a-z0-9][a-z0-9-]*\.md$/.test(e.name))
      .map((e) => e.name)
      .sort()
      .map((f) => `wissen/${f}`)
  ]

  const index = (id: string, content: string): void => {
    sqlite.prepare('delete from notes_fts where id = ?').run(id)
    sqlite.prepare('insert into notes_fts (id, title, body) values (?, ?, ?)').run(id, titleOf(content, id), content)
  }

  const versions = (id: string): string[] =>
    readdirSync(historyDir)
      .filter((f) => f.startsWith(historyPrefix(id)))
      .sort()

  function snapshot(id: string, source: WriteSource): void {
    const file = safeNotePath(root, id)
    if (!existsSync(file)) return
    // Timestamp without ':' so the name is valid on Windows; sorts chronologically.
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    // Fixed-width sequence keeps same-millisecond versions in write order when sorted by name.
    const name = (n: number): string => `${historyPrefix(id)}${stamp}-${String(n).padStart(3, '0')}.${source}.md`
    let n = 0
    while (versions(id).some((v) => v.startsWith(`${historyPrefix(id)}${stamp}-${String(n).padStart(3, '0')}.`))) n++
    writeFileSync(join(historyDir, name(n)), readFileSync(file))
    for (const old of versions(id).slice(0, -KEEP_VERSIONS)) rmSync(join(historyDir, old))
  }

  function reindex(): void {
    sqlite.prepare('delete from notes_fts').run()
    for (const id of ids()) index(id, readFileSync(safeNotePath(root, id), 'utf8'))
  }

  function write(id: string, content: string, source: WriteSource): void {
    const file = safeNotePath(root, id)
    snapshot(id, source)
    writeFileSync(file, content)
    index(id, content)
  }

  reindex()

  return {
    reindex,

    list(): NoteSummary[] {
      return ids().map((id) => {
        const file = safeNotePath(root, id)
        return { id, title: titleOf(readFileSync(file, 'utf8'), id), modified: statSync(file).mtimeMs }
      })
    },

    read: (id: string): string => readFileSync(safeNotePath(root, id), 'utf8'),

    create(title: string, source: WriteSource): string {
      const id = noteIdFor(title, (candidate) => existsSync(join(root, candidate)))
      write(id, `# ${title.trim()}\n\n`, source)
      return id
    },

    write,

    delete(id: string, source: WriteSource): void {
      if (id === COMPASS_ID) throw new Error('The family compass cannot be deleted')
      snapshot(id, source)
      rmSync(safeNotePath(root, id))
      sqlite.prepare('delete from notes_fts where id = ?').run(id)
    },

    hasHistory: (id: string): boolean => versions(id).length > 0,

    versions: (id: string): string[] => versions(id),

    restorePrevious(id: string, source: WriteSource): void {
      const latest = versions(id).at(-1)
      if (!latest) throw new Error(`No history for ${id}`)
      write(id, readFileSync(join(historyDir, latest), 'utf8'), source)
    },

    search(query: string): SearchHit[] {
      const terms = query.match(/[\p{L}\p{N}]+/gu)
      if (!terms) return []
      // Each word becomes a quoted prefix term, so user input can never be FTS syntax.
      const match = terms.map((t) => `"${t.replace(/"/g, '""')}"*`).join(' ')
      return sqlite
        .prepare(
          `select id, title, snippet(notes_fts, 2, '[', ']', '…', 12) as snippet
           from notes_fts where notes_fts match ? order by rank limit 50`
        )
        .all(match) as SearchHit[]
    }
  }
}

export type Vault = ReturnType<typeof createVault>
