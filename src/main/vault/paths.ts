import { lstatSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'

export const COMPASS_ID = 'familienkompass.md'
const NOTE_ID = /^wissen\/[a-z0-9][a-z0-9-]*\.md$/

export class InvalidNoteIdError extends Error {}

/** Trust boundary for renderer and LLM input: only the compass and flat notes under wissen/. */
export function resolveNotePath(root: string, id: string): string {
  if (isAbsolute(id) || (id !== COMPASS_ID && !NOTE_ID.test(id))) throw new InvalidNoteIdError(id)
  const full = resolve(root, id)
  const rel = relative(root, full)
  if (rel.startsWith('..') || isAbsolute(rel) || rel.split(sep).includes('..')) throw new InvalidNoteIdError(id)
  return full
}

/** Throws if `path` or any existing directory between it and `root` is a symlink: lexical checks alone would follow it out of the vault. */
export function assertNoSymlink(root: string, path: string): void {
  for (let p = path; p.length >= root.length; p = dirname(p)) {
    try {
      if (lstatSync(p).isSymbolicLink()) throw new InvalidNoteIdError(`symlink: ${relative(root, p) || '.'}`)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    if (p === root || p === dirname(p)) break
  }
}

/** resolveNotePath plus the filesystem check; use this before every read or write. */
export function safeNotePath(root: string, id: string): string {
  const full = resolveNotePath(root, id)
  assertNoSymlink(root, full)
  return full
}

const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }

export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => UMLAUTS[c]!)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  // Capped so note and history file names stay well under the 255-byte limit.
  return slug.slice(0, MAX_SLUG).replace(/-+$/, '') || 'notiz'
}

export const MAX_SLUG = 80

export function noteIdFor(title: string, exists: (id: string) => boolean): string {
  const base = slugify(title)
  let id = `wissen/${base}.md`
  for (let n = 2; exists(id); n++) id = `wissen/${base}-${n}.md`
  return id
}
