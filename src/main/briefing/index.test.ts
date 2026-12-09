import { MockLanguageModelV4 } from 'ai/test'
import { APICallError } from 'ai'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import { openDatabase, type OpenResult } from '../db'
import { createTaskStore, type TaskStore } from '../tasks'
import { createBriefings } from './index'

let opened: OpenResult
let tasks: TaskStore
let clock: Date
const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } }

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-brief-'))
  opened = await openDatabase({ file: join(dir, 'db'), migrationsFolder: join(__dirname, '../../../drizzle'), backupDir: join(dir, 'b') })
  clock = new Date(2026, 11, 13, 18, 1)
  tasks = createTaskStore(opened.db, () => clock)
  return () => opened.sqlite.close()
})

function setup(model: MockLanguageModelV4, events: () => Promise<never[] | undefined> = async () => []) {
  return createBriefings({ db: opened.db, getModel: () => model, getSettings: () => DEFAULT_SETTINGS, tasks, events, now: () => clock })
}

test('briefing uses tasks and events and is due once', async () => {
  tasks.create({ title: 'Elternbrief unterschreiben', due: '2026-12-10', assignee: 'a', recurrence: null })
  tasks.create({ title: 'Laterne basteln', due: '2026-12-15', assignee: 'shared', recurrence: null })
  let prompt = ''
  const model = new MockLanguageModelV4({
    doGenerate: async (o) => {
      prompt = JSON.stringify(o.prompt)
      return { content: [{ type: 'text', text: 'Ruhige Woche.' }], finishReason: { unified: 'stop', raw: 'stop' }, usage, warnings: [] }
    }
  })
  const b = setup(model)
  expect((await b.tick())?.text).toBe('Ruhige Woche.')
  expect(prompt).toContain('Elternbrief unterschreiben')
  expect(prompt).toContain('Laterne basteln')
  expect(await b.tick()).toBeUndefined()
  expect(b.latest()?.text).toBe('Ruhige Woche.')
})

test('without calendar the prompt says so', async () => {
  let prompt = ''
  const model = new MockLanguageModelV4({
    doGenerate: async (o) => {
      prompt = JSON.stringify(o.prompt)
      return { content: [{ type: 'text', text: 'x' }], finishReason: { unified: 'stop', raw: 'stop' }, usage, warnings: [] }
    }
  })
  await setup(model, async () => undefined).runNow()
  expect(prompt).toContain('Kein Google-Kalender verbunden')
})

test('failure is stored, marks the run and is not retried every tick', async () => {
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      throw new APICallError({ message: 'x', url: 'u', requestBodyValues: {}, statusCode: 429 })
    }
  })
  const b = setup(model)
  expect(await b.tick()).toMatchObject({ text: null, error: 'quota' })
  expect(await b.tick()).toBeUndefined()
})

test('dismiss hides the card until the next briefing', async () => {
  const model = new MockLanguageModelV4({ doGenerate: { content: [{ type: 'text', text: 'x' }], finishReason: { unified: 'stop', raw: 'stop' }, usage, warnings: [] } })
  const b = setup(model)
  const v = await b.runNow()
  b.dismiss(v.id)
  expect(b.latest()).toBeNull()
  clock = new Date(2026, 11, 20, 18, 5)
  await b.tick()
  expect(b.latest()?.text).toBe('x')
})
