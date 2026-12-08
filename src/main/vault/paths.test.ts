import { resolve } from 'node:path'
import { expect, test } from 'vitest'
import { InvalidNoteIdError, noteIdFor, resolveNotePath, slugify } from './paths'

// resolve() makes the root absolute on Windows too (adds the drive letter).
const root = resolve('/data', 'memory')

test.each(['familienkompass.md', 'wissen/schuhgroessen.md', 'wissen/a-2.md'])('accepts %s', (id) => {
  expect(resolveNotePath(root, id).startsWith(root)).toBe(true)
})

test.each([
  '../../family-brain.db',
  'wissen/../../x.md',
  '/etc/passwd',
  'C:\\Windows\\x.md',
  'wissen/notiz.txt',
  'wissen/sub/x.md',
  '.history/x.md',
  'wissen/..md',
  'other.md',
  ''
])('rejects %s', (id) => {
  expect(() => resolveNotePath(root, id)).toThrow(InvalidNoteIdError)
})

test('slugify handles umlauts and symbols', () => {
  expect(slugify('Schuhgrößen & Übergänge!')).toBe('schuhgroessen-uebergaenge')
  expect(slugify('Café')).toBe('cafe')
  expect(slugify('!!!')).toBe('notiz')
})

test('noteIdFor avoids collisions', () => {
  const taken = new Set(['wissen/arzt.md', 'wissen/arzt-2.md'])
  expect(noteIdFor('Arzt', (id) => taken.has(id))).toBe('wissen/arzt-3.md')
})
