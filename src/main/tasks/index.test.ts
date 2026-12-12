import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createTaskStore, TaskValidationError } from './index'

let opened: OpenResult
let clock = new Date(2026, 11, 5, 10)

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-tasks-'))
  opened = await openDatabase({ file: join(dir, 'db'), migrationsFolder: join(__dirname, '../../../drizzle'), backupDir: join(dir, 'b') })
  clock = new Date(2026, 11, 5, 10)
  return () => opened.sqlite.close()
})

const store = () => createTaskStore(opened.db, () => clock)
const draft = { title: 'Turnbeutel waschen', due: '2026-12-06', assignee: 'a' as const, recurrence: null }

test('create and list open tasks', () => {
  const s = store()
  const t = s.create(draft)
  expect(s.list(false)).toEqual([{ ...draft, id: t.id, link: null, doneAt: null, updatedAt: clock.toISOString(), external: false }])
})

test('every change stamps updatedAt', () => {
  const s = store()
  const t = s.create(draft)
  clock = new Date(2026, 11, 5, 11)
  expect(s.update(t.id, { ...draft, title: 'Neu' }).updatedAt).toBe(clock.toISOString())
  clock = new Date(2026, 11, 5, 12)
  s.complete(t.id)
  expect(s.get(t.id)?.updatedAt).toBe(clock.toISOString())
})

test('empty title and invalid date are rejected', () => {
  expect(() => store().create({ ...draft, title: '  ' })).toThrow(TaskValidationError)
  expect(() => store().create({ ...draft, due: '2026-02-30' })).toThrow(TaskValidationError)
})

test('completed tasks leave the open list but stay stored', () => {
  const s = store()
  const t = s.create(draft)
  expect(s.complete(t.id)).toBeNull()
  expect(s.list(false)).toEqual([])
  expect(s.list(true)[0]).toMatchObject({ id: t.id, doneAt: expect.any(String) })
  expect(() => s.complete(t.id)).toThrow(TaskValidationError)
})

test('routine creates the next instance on completion', () => {
  const s = store()
  const t = s.create({ ...draft, title: 'Bettwäsche', due: '2026-12-01', recurrence: { kind: 'weeks', n: 2 } })
  const next = s.complete(t.id)
  expect(next).toMatchObject({ title: 'Bettwäsche', due: '2026-12-19', recurrence: { kind: 'weeks', n: 2 }, doneAt: null })
  expect(s.list(false).map((x) => x.due)).toEqual(['2026-12-19'])
})

test('due buckets split overdue and today', () => {
  const s = store()
  s.create({ ...draft, title: 'gestern', due: '2026-12-04' })
  s.create({ ...draft, title: 'heute', due: '2026-12-05' })
  s.create({ ...draft, title: 'morgen', due: '2026-12-06' })
  s.create({ ...draft, title: 'ohne', due: null })
  const b = s.dueBuckets()
  expect(b.overdue.map((t) => t.title)).toEqual(['gestern'])
  expect(b.today.map((t) => t.title)).toEqual(['heute'])
})

test('upgrading an existing database backfills updatedAt from createdAt', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-tasks-up-'))
  const folder = join(dir, 'drizzle')
  cpSync(join(__dirname, '../../../drizzle'), folder, { recursive: true })
  const journalFile = join(folder, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8'))
  const before = journal.entries.findIndex((e: { tag: string }) => e.tag.endsWith('notion_sync'))
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, before) }))
  const file = join(dir, 'db')
  let db = await openDatabase({ file, migrationsFolder: folder, backupDir: join(dir, 'b') })
  db.sqlite.prepare("insert into tasks (title, assignee, created_at) values ('alt', 'a', '2026-01-01T00:00:00.000Z')").run()
  db.sqlite.close()
  writeFileSync(journalFile, JSON.stringify(journal))
  db = await openDatabase({ file, migrationsFolder: folder, backupDir: join(dir, 'b') })
  expect(createTaskStore(db.db).list(false)[0]?.updatedAt).toBe('2026-01-01T00:00:00.000Z')
  db.sqlite.close()
})
