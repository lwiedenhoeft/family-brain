import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createVault, KEEP_VERSIONS } from './index'

let root: string
let opened: OpenResult

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-vault-'))
  root = join(dir, 'memory')
  opened = await openDatabase({ file: join(dir, 'db'), migrationsFolder: join(__dirname, '../../../drizzle'), backupDir: join(dir, 'b') })
  return () => opened.sqlite.close()
})

const history = () => readdirSync(join(root, '.history'))

test('creates the family compass template first in the list', () => {
  const vault = createVault(root, opened.sqlite)
  expect(existsSync(join(root, 'familienkompass.md'))).toBe(true)
  vault.create('Arzt', 'user')
  expect(vault.list().map((n) => n.id)).toEqual(['familienkompass.md', 'wissen/arzt.md'])
  expect(vault.list()[0]!.title).toBe('Familienkompass')
})

test('create writes a markdown file with title heading', () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('Schuhgrößen', 'user')
  expect(id).toBe('wissen/schuhgroessen.md')
  expect(readFileSync(join(root, id), 'utf8')).toBe('# Schuhgrößen\n\n')
})

test('write snapshots the previous version with its source', () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('Arzt', 'user')
  vault.write(id, '# Arzt\n\nDr. Meier', 'llm')
  const files = history()
  expect(files).toHaveLength(1)
  expect(files[0]).toMatch(/^wissen__arzt\.md\..*\.llm\.md$/)
  expect(readFileSync(join(root, '.history', files[0]!), 'utf8')).toBe('# Arzt\n\n')
})

test(`keeps the newest ${KEEP_VERSIONS} versions`, () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('Arzt', 'user')
  for (let i = 1; i <= KEEP_VERSIONS + 1; i++) vault.write(id, `v${i}`, 'user')
  expect(vault.versions(id)).toHaveLength(KEEP_VERSIONS)
})

test('restorePrevious brings back the last version and snapshots the current one', () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('Arzt', 'user')
  vault.write(id, 'alt', 'user')
  vault.write(id, 'kaputt', 'llm')
  vault.restorePrevious(id, 'user')
  expect(vault.read(id)).toBe('alt')
  expect(vault.versions(id).map((v) => readFileSync(join(root, '.history', v), 'utf8'))).toContain('kaputt')
})

test('delete keeps the last version in history and refuses the compass', () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('Arzt', 'user')
  vault.write(id, 'wichtig', 'user')
  vault.delete(id, 'user')
  expect(existsSync(join(root, id))).toBe(false)
  expect(readFileSync(join(root, '.history', vault.versions(id).at(-1)!), 'utf8')).toBe('wichtig')
  expect(() => vault.delete('familienkompass.md', 'user')).toThrow()
})

test('search finds prefix matches with snippet', () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('Kinder', 'user')
  vault.write(id, '# Kinder\n\nLena trägt Größe 32 Schuhe.', 'user')
  const hits = vault.search('Schuh')
  expect(hits).toHaveLength(1)
  expect(hits[0]).toMatchObject({ id, title: 'Kinder' })
  expect(hits[0]!.snippet).toContain('[Schuhe]')
})

test('search treats FTS syntax as plain words', () => {
  const vault = createVault(root, opened.sqlite)
  expect(() => vault.search('"foo" OR bar* NEAR( ) -')).not.toThrow()
  expect(vault.search('***')).toEqual([])
})

test('search ignores diacritics', () => {
  const vault = createVault(root, opened.sqlite)
  vault.write(vault.create('Café', 'user'), '# Café\n\nLieblingscafé am Markt', 'user')
  expect(vault.search('cafe')).toHaveLength(1)
})

test('external edits are found after reindex on next start', () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('Arzt', 'user')
  writeFileSync(join(root, id), '# Arzt\n\nKinderärztin Dr. Yilmaz')
  expect(vault.search('Yilmaz')).toEqual([])
  createVault(root, opened.sqlite)
  expect(vault.search('Yilmaz')).toHaveLength(1)
})

test('rejects ids outside the vault', () => {
  const vault = createVault(root, opened.sqlite)
  expect(() => vault.write('../db', 'x', 'llm')).toThrow()
  expect(() => vault.read('../../etc/passwd')).toThrow()
})

// Creating symlinks on Windows needs admin rights; the check itself is platform-independent.
test.skipIf(process.platform === 'win32')('symlinked notes and folders are rejected', () => {
  const vault = createVault(root, opened.sqlite)
  const outside = mkdtempSync(join(tmpdir(), 'fb-outside-'))
  writeFileSync(join(outside, 'secret.md'), '# Geheim')
  symlinkSync(join(outside, 'secret.md'), join(root, 'wissen', 'linked.md'))
  expect(() => vault.read('wissen/linked.md')).toThrow()
  expect(() => vault.write('wissen/linked.md', 'x', 'llm')).toThrow()
  expect(vault.list().map((n) => n.id)).not.toContain('wissen/linked.md')
  expect(readFileSync(join(outside, 'secret.md'), 'utf8')).toBe('# Geheim')
})

test.skipIf(process.platform === 'win32')('symlinked wissen folder stops the vault from starting', () => {
  const outside = mkdtempSync(join(tmpdir(), 'fb-outside-'))
  const fresh = join(mkdtempSync(join(tmpdir(), 'fb-root-')), 'memory')
  mkdirSync(fresh)
  symlinkSync(outside, join(fresh, 'wissen'))
  expect(() => createVault(fresh, opened.sqlite)).toThrow()
})

test('very long titles still allow history files', () => {
  const vault = createVault(root, opened.sqlite)
  const id = vault.create('a'.repeat(220), 'user')
  expect(id.length).toBeLessThan(100)
  vault.write(id, 'v2', 'user')
  expect(vault.versions(id)).toHaveLength(1)
})
