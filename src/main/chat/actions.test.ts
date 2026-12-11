import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createVault, type Vault } from '../vault'
import type { ActionProposal } from '../../shared/chat'
import { ActionError, createActionRegistry, StaleActionError } from './actions'

let opened: OpenResult
let vault: Vault
let root: string

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-actions-'))
  root = join(dir, 'memory')
  opened = await openDatabase({
    file: join(dir, 'db'),
    migrationsFolder: join(__dirname, '../../../drizzle'),
    backupDir: join(dir, 'b')
  })
  vault = createVault(root, opened.sqlite)
  return () => opened.sqlite.close()
})

test('pending proposal changes nothing until confirmed', async () => {
  const reg = createActionRegistry(vault)
  const a = await reg.propose(
    { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'neu' } },
    'Kompass ergänzen',
    { external: false, auto: false }
  )
  expect(a.status).toBe('pending')
  expect(vault.read('familienkompass.md')).not.toBe('neu')
  expect((await reg.confirm(a.id)).status).toBe('applied')
  expect(vault.read('familienkompass.md')).toBe('neu')
  expect(readdirSync(join(root, '.history')).some((f) => f.endsWith('.llm.md'))).toBe(true)
})

test('confirm with edit writes edited content but keeps the target', async () => {
  const reg = createActionRegistry(vault)
  const a = await reg.propose(
    { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'KI' } },
    'x',
    { external: false, auto: false }
  )
  await reg.confirm(a.id, { target: '../../evil.md', content: 'Nutzer' })
  expect(vault.read('familienkompass.md')).toBe('Nutzer')
})

test('create action makes a new note', async () => {
  const reg = createActionRegistry(vault)
  const a = await reg.propose(
    {
      kind: 'vault.create',
      payload: { target: 'Kinderarzt', content: '# Kinderarzt\n\nDr. Yilmaz' }
    },
    'Neue Notiz',
    { external: false, auto: false }
  )
  await reg.confirm(a.id)
  expect(vault.read('wissen/kinderarzt.md')).toContain('Dr. Yilmaz')
})

test('discard writes nothing; second decision fails', async () => {
  const reg = createActionRegistry(vault)
  const before = vault.read('familienkompass.md')
  const a = await reg.propose(
    { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'neu' } },
    'x',
    { external: false, auto: false }
  )
  expect(reg.discard(a.id).status).toBe('discarded')
  expect(vault.read('familienkompass.md')).toBe(before)
  await expect(reg.confirm(a.id)).rejects.toThrow(ActionError)
  expect(() => reg.discard('nope')).toThrow(ActionError)
})

test('auto proposal applies immediately', async () => {
  const reg = createActionRegistry(vault)
  const a = await reg.propose(
    { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'auto' } },
    'x',
    { external: false, auto: true }
  )
  expect(a.status).toBe('auto-applied')
  expect(vault.read('familienkompass.md')).toBe('auto')
})

test('task proposals create tasks only when confirmed, with edits', async () => {
  const { createTaskStore } = await import('../tasks')
  const tasks = createTaskStore(opened.db)
  const reg = createActionRegistry(vault, { tasks })
  const a = await reg.propose(
    {
      kind: 'task.create',
      payload: {
        title: 'Brief unterschreiben',
        due: '2026-12-11',
        assignee: 'shared',
        recurrence: null
      }
    },
    'Aufgabe',
    { external: false, auto: false }
  )
  expect(tasks.list(false)).toEqual([])
  await reg.confirm(a.id, {
    title: 'Elternbrief unterschreiben',
    due: '2026-12-10',
    assignee: 'a',
    recurrence: null
  })
  expect(tasks.list(false)).toMatchObject([
    { title: 'Elternbrief unterschreiben', due: '2026-12-10', assignee: 'a' }
  ])
})

test('confirming a stale proposal is rejected instead of overwriting newer changes', async () => {
  const reg = createActionRegistry(vault)
  const first = await reg.propose(
    { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'Version A' } },
    'eins',
    { external: false, auto: false }
  )
  const second = await reg.propose(
    { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'Version B' } },
    'zwei',
    { external: false, auto: false }
  )
  await reg.confirm(first.id)
  await expect(reg.confirm(second.id)).rejects.toThrow(StaleActionError)
  expect(vault.read('familienkompass.md')).toBe('Version A')
  expect(reg.get(second.id)?.status).toBe('pending')
})

test('calendar action: a second confirm or a discard while the write is in flight is rejected', async () => {
  let release!: () => void
  const created: string[] = []
  const reg = createActionRegistry(vault, {
    createEvent: (d) => new Promise((resolve) => (release = () => resolve(created.push(d.title))))
  })
  const a = await reg.propose(
    {
      kind: 'calendar.create',
      payload: { title: 'Elternabend', start: '2026-11-11T17:00:00+01:00', allDay: false }
    },
    'x',
    { external: true, auto: false }
  )
  const first = reg.confirm(a.id)
  await expect(reg.confirm(a.id)).rejects.toThrow(ActionError)
  expect(() => reg.discard(a.id)).toThrow(ActionError)
  release()
  expect((await first).status).toBe('applied')
  expect(created).toEqual(['Elternabend'])
})

test('a failed calendar write leaves the action pending for a retry', async () => {
  const reg = createActionRegistry(vault, {
    createEvent: () => Promise.reject(new Error('offline'))
  })
  const a = await reg.propose(
    { kind: 'calendar.create', payload: { title: 'x', start: '2026-11-11', allDay: true } },
    'x',
    { external: true, auto: false }
  )
  await expect(reg.confirm(a.id)).rejects.toThrow('offline')
  expect(reg.get(a.id)?.status).toBe('pending')
})

test('outbound proposals can never be auto-applied', async () => {
  const reg = createActionRegistry(vault, { createEvent: async () => undefined })
  await expect(
    reg.propose(
      { kind: 'calendar.create', payload: { title: 'x', start: '2026-11-11', allDay: true } },
      'x',
      { external: false, auto: true }
    )
  ).rejects.toThrow(ActionError)
})

describe('confirmAll', () => {
  const task = (title: string): ActionProposal => ({
    kind: 'task.create',
    payload: { title, due: null, assignee: 'shared', recurrence: null }
  })
  const event = {
    kind: 'calendar.create',
    payload: { title: 'Ausflug', start: '2027-12-10', allDay: true }
  } as const

  test('applies every card in order and reports each as applied', async () => {
    const order: string[] = []
    const reg = createActionRegistry(vault, {
      tasks: { create: (d: { title: string }) => order.push(d.title) } as never,
      createEvent: async (d) => order.push(d.title)
    })
    const ids = [
      (await reg.propose(task('Geld mitgeben'), 'a', { external: true, auto: false })).id,
      (await reg.propose(task('Regenjacke'), 'b', { external: true, auto: false })).id,
      (await reg.propose(event, 'c', { external: true, auto: false })).id
    ]
    const results = await reg.confirmAll(ids)
    expect(results.map((r) => [r.id, r.ok && r.action.status])).toEqual(
      ids.map((id) => [id, 'applied'])
    )
    expect(order).toEqual(['Geld mitgeben', 'Regenjacke', 'Ausflug'])
  })

  test('a card discarded before stays discarded and is not applied', async () => {
    const created: string[] = []
    const reg = createActionRegistry(vault, {
      tasks: { create: (d: { title: string }) => created.push(d.title) } as never
    })
    const a = await reg.propose(task('eins'), 'a', { external: false, auto: false })
    const b = await reg.propose(task('zwei'), 'b', { external: false, auto: false })
    reg.discard(a.id)
    const results = await reg.confirmAll([a.id, b.id])
    expect(results[0]).toMatchObject({ id: a.id, ok: false })
    expect(reg.get(a.id)?.status).toBe('discarded')
    expect(results[1]).toMatchObject({ id: b.id, ok: true })
    expect(created).toEqual(['zwei'])
  })

  test('one failure does not stop the rest; the failed card stays pending with its reason', async () => {
    const created: string[] = []
    const reg = createActionRegistry(vault, {
      tasks: { create: (d: { title: string }) => created.push(d.title) } as never,
      createEvent: () => Promise.reject(new Error('Google unreachable'))
    })
    const a = await reg.propose(task('vorher'), 'a', { external: true, auto: false })
    const b = await reg.propose(event, 'b', { external: true, auto: false })
    const c = await reg.propose(task('nachher'), 'c', { external: true, auto: false })
    const results = await reg.confirmAll([a.id, b.id, c.id])
    expect(results.map((r) => r.ok)).toEqual([true, false, true])
    expect(results[1]).toMatchObject({ ok: false, error: 'Google unreachable' })
    expect(reg.get(b.id)?.status).toBe('pending')
    expect(created).toEqual(['vorher', 'nachher'])
  })

  test('a stale note in the bundle is reported, not overwritten', async () => {
    const reg = createActionRegistry(vault)
    const a = await reg.propose(
      { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'A' } },
      'a',
      { external: false, auto: false }
    )
    const b = await reg.propose(
      { kind: 'vault.write', payload: { target: 'familienkompass.md', content: 'B' } },
      'b',
      { external: false, auto: false }
    )
    const results = await reg.confirmAll([a.id, b.id])
    expect(results[1]).toMatchObject({ ok: false, error: expect.stringContaining('changed since') })
    expect(vault.read('familienkompass.md')).toBe('A')
  })
})
