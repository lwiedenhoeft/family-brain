import { isAbsolute, relative, resolve, sep } from 'node:path'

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

const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }

export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => UMLAUTS[c]!)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'notiz'
}

export function noteIdFor(title: string, exists: (id: string) => boolean): string {
  const base = slugify(title)
  let id = `wissen/${base}.md`
  for (let n = 2; exists(id); n++) id = `wissen/${base}-${n}.md`
  return id
}
