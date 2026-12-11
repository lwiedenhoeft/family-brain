import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createTaskStore, type TaskStore } from '../tasks'
import { createNotionSync, type NotionSync } from './sync'
import { createFakeTable, type FakeTable } from './table'

let opened: OpenResult
let tasks: TaskStore
let notion: FakeTable
let sync: NotionSync
let clock: Date

const tick = (minutes = 1): Date => (clock = new Date(clock.getTime() + minutes * 60_000))

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-notion-'))
  opened = await openDatabase({ file: join(dir, 'db'), migrationsFolder: join(__dirname, '../../../drizzle'), backupDir: join(dir, 'b') })
  clock = new Date(2026, 11, 9, 10)
  tasks = createTaskStore(opened.db, () => clock)
  notion = createFakeTable(() => clock)
  sync = createNotionSync({ db: opened.db, tasks, table: notion.table, names: () => ({ a: 'Anna', b: 'Ben' }), now: () => clock })
  return () => opened.sqlite.close()
})

const rows = async () => (await notion.table.list()).sort((x, y) => x.title.localeCompare(y.title))
const draft = { title: 'Turnbeutel waschen', due: '2026-12-11', assignee: 'a' as const, recurrence: null }

test('local open tasks go to Notion with names and recurrence text; done tasks stay local', async () => {
  tasks.create(draft)
  tasks.create({ title: 'Müll', due: null, assignee: 'shared', recurrence: { kind: 'weekday', day: 1 } })
  tasks.complete(tasks.create({ ...draft, title: 'Alt' }).id)
  await sync.run()
  expect(await rows()).toMatchObject([
    { title: 'Müll', assignee: 'Gemeinsam', recurrence: 'jeden Montag', done: false },
    { title: 'Turnbeutel waschen', due: '2026-12-11', assignee: 'Anna', fbId: expect.stringMatching(/^\d+$/) }
  ])
  // A second run changes nothing.
  const before = JSON.stringify(await rows())
  await sync.run()
  expect(JSON.stringify(await rows())).toBe(before)
})

test('a row created on the phone becomes exactly one local task, even after a crash before the write-back', async () => {
  const row = await notion.add({ title: 'Geschenk kaufen', due: '2026-12-12', assignee: 'Ben' })
  const update = notion.table.update
  notion.table.update = async () => {
    throw new Error('connection lost')
  }
  await expect(sync.run()).rejects.toThrow('connection lost')
  notion.table.update = update
  await sync.run()
  await sync.run()
  expect(tasks.list(false)).toMatchObject([{ title: 'Geschenk kaufen', due: '2026-12-12', assignee: 'b' }])
  expect(notion.rows.get(row.pageId)?.fbId).toBe(String(tasks.list(false)[0]!.id))
  expect(await rows()).toHaveLength(1)
})

test('a row we created but never linked (crash) is adopted, not imported twice', async () => {
  const t = tasks.create(draft)
  await notion.table.create({ title: t.title, due: t.due, assignee: 'Anna', done: false, recurrence: '', fbId: String(t.id) })
  await sync.run()
  expect(tasks.list(false)).toHaveLength(1)
  expect(await rows()).toHaveLength(1)
})

test('an adopted row does not overwrite a desktop edit made after the crash', async () => {
  const t = tasks.create(draft)
  await notion.table.create({ title: t.title, due: t.due, assignee: 'Anna', done: false, recurrence: '', fbId: String(t.id) })
  tick()
  tasks.update(t.id, { ...draft, title: 'Nach dem Absturz geändert' })
  await sync.run()
  expect(tasks.get(t.id)?.title).toBe('Nach dem Absturz geändert')
  expect((await rows()).map((r) => r.title)).toEqual(['Nach dem Absturz geändert'])
})

test('an orphaned row of a task deleted on the desktop is archived, not resurrected', async () => {
  const t = tasks.create(draft)
  const row = await notion.table.create({ title: t.title, due: t.due, assignee: 'Anna', done: false, recurrence: '', fbId: String(t.id) })
  tasks.delete(t.id)
  await sync.run()
  expect(tasks.list(true)).toEqual([])
  expect(notion.archived.has(row.pageId)).toBe(true)
})

test('a crash while recreating a row removed in Notion leaves one task and one row', async () => {
  const t = tasks.create(draft)
  await sync.run()
  notion.remove((await rows())[0]!.pageId)
  // The replacement row is created, then the app dies before the link is swapped.
  const create = notion.table.create
  notion.table.create = async (f) => {
    await create(f)
    throw new Error('crash')
  }
  await expect(sync.run()).rejects.toThrow('crash')
  notion.table.create = create
  await sync.run()
  await sync.run()
  expect(tasks.list(true).map((x) => x.id)).toEqual([t.id])
  expect(await rows()).toHaveLength(1)
})

test('a desktop edit made while Notion answers is kept and sent on the next run', async () => {
  const t = tasks.create(draft)
  await sync.run()
  const pageId = (await rows())[0]!.pageId
  tick()
  await notion.edit(pageId, { due: '2026-12-20' })
  tasks.update(t.id, { ...draft, assignee: 'b' })
  const update = notion.table.update
  notion.table.update = async (id, f) => {
    tasks.update(t.id, { ...draft, assignee: 'b', title: 'Während des Abgleichs' })
    notion.table.update = update
    return update(id, f)
  }
  await sync.run()
  expect(tasks.get(t.id)).toMatchObject({ title: 'Während des Abgleichs', due: '2026-12-20', assignee: 'b' })
  await sync.run()
  expect(notion.rows.get(pageId)).toMatchObject({ title: 'Während des Abgleichs', due: '2026-12-20', assignee: 'Ben' })
})

test('a task deleted while Notion answers is archived there, not recreated', async () => {
  const t = tasks.create(draft)
  const create = notion.table.create
  notion.table.create = async (f) => {
    tasks.delete(t.id)
    return create(f)
  }
  await sync.run()
  notion.table.create = create
  await sync.run()
  expect(tasks.list(true)).toEqual([])
  expect(await rows()).toEqual([])
})

test('changes flow both ways field by field', async () => {
  const t = tasks.create(draft)
  await sync.run()
  const pageId = (await rows())[0]!.pageId
  tick()
  await notion.edit(pageId, { due: '2026-12-15' })
  tick()
  tasks.update(t.id, { ...draft, title: 'Sportbeutel waschen' })
  await sync.run()
  expect(tasks.get(t.id)).toMatchObject({ title: 'Sportbeutel waschen', due: '2026-12-15' })
  expect(notion.rows.get(pageId)).toMatchObject({ title: 'Sportbeutel waschen', due: '2026-12-15' })
})

test('same field changed on both sides: the newer change wins and a notice names both values', async () => {
  const t = tasks.create(draft)
  await sync.run()
  const pageId = (await rows())[0]!.pageId
  tick()
  tasks.update(t.id, { ...draft, due: '2026-12-13' })
  tick()
  await notion.edit(pageId, { due: '2026-12-14' })
  const { notices } = await sync.run()
  expect(tasks.get(t.id)?.due).toBe('2026-12-14')
  expect(notices).toEqual([{ kind: 'conflict', title: draft.title, field: 'due', kept: 'notion', desktop: '2026-12-13', notion: '2026-12-14' }])
})

test('ticking off a routine on the phone completes it locally; the next instance appears in both lists', async () => {
  const t = tasks.create({ ...draft, title: 'Müll', recurrence: { kind: 'weeks', n: 1 } })
  await sync.run()
  tick()
  await notion.edit((await rows())[0]!.pageId, { done: true })
  await sync.run()
  expect(tasks.get(t.id)?.doneAt).not.toBeNull()
  const open = tasks.list(false)
  // "Every N weeks" counts from the day it was done.
  expect(open).toMatchObject([{ title: 'Müll', due: '2026-12-16' }])
  expect((await rows()).map((r) => [r.done, r.due])).toEqual([
    [true, '2026-12-11'],
    [false, '2026-12-16']
  ])
})

test('a task done on the desktop stays done even if Notion unticks it', async () => {
  const t = tasks.create(draft)
  await sync.run()
  tasks.complete(t.id)
  await sync.run()
  const pageId = (await rows())[0]!.pageId
  expect(notion.rows.get(pageId)?.done).toBe(true)
  tick()
  await notion.edit(pageId, { done: false })
  await sync.run()
  expect(notion.rows.get(pageId)?.done).toBe(true)
})

test('invalid rows are not imported and are reported; the recurrence column is reset', async () => {
  await notion.add({ title: '   ' })
  await notion.add({ title: 'Oma besuchen', assignee: 'Oma' })
  await notion.add({ title: 'x'.repeat(201) })
  await notion.add({ title: 'Kuchen', due: '2026-02-30' })
  await notion.add({ title: 'Bitte \u202eetsöl' })
  const t = tasks.create({ ...draft, recurrence: { kind: 'daily' } })
  await sync.run()
  const pageId = (await rows()).find((r) => r.fbId === String(t.id))!.pageId
  await notion.edit(pageId, { recurrence: 'nie' })
  const { notices } = await sync.run()
  expect(notices.map((n) => n.kind === 'invalid' && n.reason)).toEqual(['Titel fehlt', 'Unbekannte Zuständigkeit: Oma', 'Titel zu lang', 'Ungültiges Datum: 2026-02-30', 'Titel enthält Steuerzeichen'])
  expect(tasks.list(false)).toHaveLength(1)
  expect(notion.rows.get(pageId)?.recurrence).toBe('täglich')
})

test('deleting is desktop-only: a row removed in Notion comes back; a task deleted locally is archived in Notion', async () => {
  const keep = tasks.create(draft)
  const gone = tasks.create({ ...draft, title: 'Weg' })
  await sync.run()
  const byTitle = async (title: string) => (await rows()).find((r) => r.title === title)!
  notion.remove((await byTitle(draft.title)).pageId)
  const goneRow = await byTitle('Weg')
  tasks.delete(gone.id)
  await sync.run()
  expect(notion.archived.has(goneRow.pageId)).toBe(true)
  expect((await rows()).map((r) => r.title)).toEqual([draft.title])
  expect((await byTitle(draft.title)).fbId).toBe(String(keep.id))
})

test('imported tasks are marked as external content', async () => {
  const own = tasks.create(draft)
  await notion.add({ title: 'Vom Handy' })
  await sync.run()
  const fromPhone = tasks.list(false).find((t) => t.title === 'Vom Handy')!
  expect(tasks.externalIds()).toEqual(new Set([fromPhone.id]))
  // The setup guide's phone check looks for exactly this flag.
  expect(fromPhone.external).toBe(true)
  expect(tasks.get(own.id)?.external).toBe(false)
  tick()
  await notion.edit((await rows()).find((r) => r.fbId === String(own.id))!.pageId, { title: 'Geändert am Handy' })
  await sync.run()
  expect(tasks.externalIds()).toEqual(new Set([fromPhone.id, own.id]))
})

test('the mark survives the next routine instance and the end of mobile access', async () => {
  await notion.add({ title: 'Vom Handy' })
  await sync.run()
  const t = tasks.list(false)[0]!
  tasks.update(t.id, { title: t.title, due: '2026-12-10', assignee: 'shared', recurrence: { kind: 'daily' } })
  const next = tasks.complete(t.id)!
  sync.unlinkAll()
  expect(tasks.externalIds()).toEqual(new Set([t.id, next.id]))
})

test('a routine renamed and ticked off on the phone passes the mark to its next instance', async () => {
  const t = tasks.create({ ...draft, title: 'Müll', recurrence: { kind: 'daily' } })
  await sync.run()
  tick()
  await notion.edit((await rows())[0]!.pageId, { title: 'Vom Handy umbenannt', done: true })
  await sync.run()
  const next = tasks.list(false)[0]!
  expect(next.title).toBe('Vom Handy umbenannt')
  expect(tasks.externalIds()).toEqual(new Set([t.id, next.id]))
})

test('a task deleted or finished while an earlier row is created is not exported', async () => {
  const first = tasks.create({ ...draft, title: 'A' })
  const gone = tasks.create({ ...draft, title: 'B' })
  const finished = tasks.create({ ...draft, title: 'C' })
  const create = notion.table.create
  notion.table.create = async (f) => {
    if (f.title === 'A') {
      tasks.delete(gone.id)
      tasks.complete(finished.id)
    }
    return create(f)
  }
  await sync.run()
  expect((await rows()).map((r) => r.title)).toEqual([first.title])
})

test('the task link never goes to Notion', async () => {
  tasks.create({ ...draft, link: 'https://schule.example/elternbrief' })
  await sync.run()
  expect(JSON.stringify([...notion.rows.values()])).not.toContain('schule.example')
})

test('rows of tasks finished more than two weeks ago leave Notion; the task stays local', async () => {
  const t = tasks.create(draft)
  await sync.run()
  tasks.complete(t.id)
  await sync.run()
  expect(await rows()).toHaveLength(1)
  tick(15 * 24 * 60)
  await sync.run()
  expect(await rows()).toEqual([])
  expect(tasks.get(t.id)?.doneAt).not.toBeNull()
  await sync.run()
  expect(await rows()).toEqual([])
})

test('after a profile rename the rows are rewritten to the new name, even across restarts', async () => {
  let names = { a: 'Anna', b: 'Ben' }
  const make = (): NotionSync => createNotionSync({ db: opened.db, tasks, table: notion.table, names: () => names, now: () => clock })
  sync = make()
  const t = tasks.create(draft)
  await sync.run()
  names = { a: 'Annika', b: 'Ben' }
  sync = make()
  const { notices } = await sync.run()
  expect(notices).toEqual([])
  expect(tasks.get(t.id)?.assignee).toBe('a')
  expect((await rows())[0]?.assignee).toBe('Annika')
})

test('swapping the parent names keeps who is responsible', async () => {
  let names = { a: 'Anna', b: 'Ben' }
  sync = createNotionSync({ db: opened.db, tasks, table: notion.table, names: () => names, now: () => clock })
  const a = tasks.create(draft)
  const b = tasks.create({ ...draft, title: 'Für Ben', assignee: 'b' })
  await sync.run()
  names = { a: 'Ben', b: 'Anna' }
  expect((await sync.run()).notices).toEqual([])
  expect([tasks.get(a.id)?.assignee, tasks.get(b.id)?.assignee]).toEqual(['a', 'b'])
  expect((await rows()).map((r) => [r.title, r.assignee])).toEqual([['Für Ben', 'Anna'], [draft.title, 'Ben']])
})
