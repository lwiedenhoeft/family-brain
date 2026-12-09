import { afterEach, expect, test, vi } from 'vitest'
import { NotionAuthError } from './auth'
import { createMobileAccess, type MobileAccessDeps } from './index'
import { createFakeTable, NotionSchemaError } from './table'

afterEach(() => void vi.useRealTimers())

function setup(run: () => Promise<{ notices: [] }> = async () => ({ notices: [] })) {
  let connected = false
  let last: string | null = null
  let clock = new Date(2026, 11, 9, 10)
  const fake = createFakeTable()
  const calls = { run: 0, logout: 0, unlink: 0 }
  const deps: MobileAccessDeps = {
    auth: {
      login: async () => ((connected = true), { ok: true }),
      logout: async () => void ((connected = false), calls.logout++),
      connected: () => connected
    },
    table: () => fake.table,
    sync: { run: async () => (calls.run++, run()), renamed: () => undefined, importedTaskIds: () => new Set(), unlinkAll: () => void calls.unlink++ },
    lastSync: { get: () => last, set: (v) => void (last = v) },
    log: () => undefined,
    now: () => clock
  }
  return { mobile: createMobileAccess(deps), calls, fake, advance: (min: number) => (clock = new Date(clock.getTime() + min * 60_000)) }
}

test('off until set up; setup syncs once; ticks sync every five minutes', async () => {
  const { mobile, calls, advance } = setup()
  expect(mobile.status()).toEqual({ state: 'off' })
  expect(mobile.tick()).toBeUndefined()
  await mobile.setup(() => undefined)
  expect(calls.run).toBe(1)
  expect(mobile.status()).toMatchObject({ state: 'on', problem: null, lastSync: expect.any(String) })
  advance(4)
  expect(mobile.tick()).toBeUndefined()
  advance(1)
  await mobile.tick()
  expect(calls.run).toBe(2)
})

test('only one run at a time', async () => {
  let release!: () => void
  const { mobile, calls } = setup(() => new Promise((r) => (release = () => r({ notices: [] }))))
  const first = mobile.setup(() => undefined)
  await vi.waitFor(() => expect(calls.run).toBe(1))
  const again = mobile.syncNow()
  release()
  await Promise.all([first, again])
  expect(calls.run).toBe(1)
})

test('local edits are debounced into one run', async () => {
  const { mobile, calls } = setup()
  await mobile.setup(() => undefined)
  vi.useFakeTimers()
  mobile.localChanged()
  mobile.localChanged()
  mobile.localChanged()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(calls.run).toBe(2)
})

test.each([
  [new NotionAuthError('x'), 'reauth'],
  [new NotionSchemaError('x'), 'schema'],
  [new Error('ECONNRESET'), 'unavailable']
] as const)('failure %s shows as %s and keeps the last good sync time', async (error, problem) => {
  let fail = false
  const { mobile } = setup(async () => {
    if (fail) throw error
    return { notices: [] }
  })
  await mobile.setup(() => undefined)
  const good = (mobile.status() as { lastSync: string }).lastSync
  fail = true
  await mobile.syncNow()
  expect(mobile.status()).toMatchObject({ problem, lastSync: good })
})

test('stop drops the Notion copy only when asked, unlinks and logs out', async () => {
  const { mobile, calls, fake } = setup()
  await mobile.setup(() => undefined)
  await mobile.stop(false)
  expect(fake.dropped()).toBe(false)
  expect([calls.unlink, calls.logout]).toEqual([1, 1])
  expect(mobile.status()).toEqual({ state: 'off' })
  await mobile.setup(() => undefined)
  await mobile.stop(true)
  expect(fake.dropped()).toBe(true)
})
