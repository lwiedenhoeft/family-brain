import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createVault, type Vault } from '../vault'
import { ActionError, createActionRegistry, StaleActionError } from './actions'

let opened: OpenResult
let vault: Vault
let root: string

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-actions-'))
  root = join(dir, 'memory')
  opened = await openDatabase({ file: join(dir, 'db'), migrationsFolder: join(__dirname, '../../../drizzle'), backupDir: join(dir, 'b') })
  vault = createVault(root, opened.sqlite)
  return () => opened.sqlite.close()
})

test('pending proposal changes nothing until confirmed', () => {
  const reg = createActionRegistry(vault)
  const a = reg.propose({ kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'neu' } }, 'Kompass ergänzen', { external: false, auto: false })
  expect(a.status).toBe('pending')
  expect(vault.read('familienkompass.md')).not.toBe('neu')
  expect(reg.confirm(a.id).status).toBe('applied')
  expect(vault.read('familienkompass.md')).toBe('neu')
  expect(readdirSync(join(root, '.history')).some((f) => f.endsWith('.llm.md'))).toBe(true)
})

test('confirm with edit writes edited content but keeps the target', () => {
  const reg = createActionRegistry(vault)
  const a = reg.propose({ kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'KI' } }, 'x', { external: false, auto: false })
  reg.confirm(a.id, { target: '../../evil.md', content: 'Nutzer' })
  expect(vault.read('familienkompass.md')).toBe('Nutzer')
})

test('create action makes a new note', () => {
  const reg = createActionRegistry(vault)
  const a = reg.propose({ kind: 'vault.create', payload: { target: 'Kinderarzt', content: '# Kinderarzt\n\nDr. Yilmaz' } }, 'Neue Notiz', { external: false, auto: false })
  reg.confirm(a.id)
  expect(vault.read('wissen/kinderarzt.md')).toContain('Dr. Yilmaz')
})

test('discard writes nothing; second decision fails', () => {
  const reg = createActionRegistry(vault)
  const before = vault.read('familienkompass.md')
  const a = reg.propose({ kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'neu' } }, 'x', { external: false, auto: false })
  expect(reg.discard(a.id).status).toBe('discarded')
  expect(vault.read('familienkompass.md')).toBe(before)
  expect(() => reg.confirm(a.id)).toThrow(ActionError)
  expect(() => reg.discard('nope')).toThrow(ActionError)
})

test('auto proposal applies immediately', () => {
  const reg = createActionRegistry(vault)
  const a = reg.propose({ kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'auto' } }, 'x', { external: false, auto: true })
  expect(a.status).toBe('auto-applied')
  expect(vault.read('familienkompass.md')).toBe('auto')
})

test('task proposals create tasks only when confirmed, with edits', async () => {
  const { createTaskStore } = await import('../tasks')
  const tasks = createTaskStore(opened.db)
  const reg = createActionRegistry(vault, tasks)
  const a = reg.propose({ kind: 'task.create', payload: { title: 'Brief unterschreiben', due: '2026-12-11', assignee: 'shared', recurrence: null } }, 'Aufgabe', { external: false, auto: false })
  expect(tasks.list(false)).toEqual([])
  reg.confirm(a.id, { title: 'Elternbrief unterschreiben', due: '2026-12-10', assignee: 'a', recurrence: null })
  expect(tasks.list(false)).toMatchObject([{ title: 'Elternbrief unterschreiben', due: '2026-12-10', assignee: 'a' }])
})

test('confirming a stale proposal is rejected instead of overwriting newer changes', () => {
  const reg = createActionRegistry(vault)
  const first = reg.propose({ kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'Version A' } }, 'eins', { external: false, auto: false })
  const second = reg.propose({ kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'Version B' } }, 'zwei', { external: false, auto: false })
  reg.confirm(first.id)
  expect(() => reg.confirm(second.id)).toThrow(StaleActionError)
  expect(vault.read('familienkompass.md')).toBe('Version A')
  expect(reg.get(second.id)?.status).toBe('pending')
})
