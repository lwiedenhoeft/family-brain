import { afterEach, expect, test, vi } from 'vitest'
import { NotionAuthError } from './auth'
import { createMobileAccess, type MobileAccessDeps } from './index'
import type { SyncNotice } from '../../shared/mobile'
import { createFakeTable, NotionFormatError, NotionLimitError, NotionSchemaError } from './table'

afterEach(() => void vi.useRealTimers())

function setup(run: () => Promise<{ notices: SyncNotice[] }> = async () => ({ notices: [] })) {
  let connected = false
  let last: string | null = null
  let clock = new Date(2026, 11, 9, 10)
  const fake = createFakeTable()
  const calls = { run: 0, logout: 0, unlink: 0, reset: 0 }
  let writing = false
  const deps: MobileAccessDeps = {
    auth: {
      login: async (open) => (
        await open('https://notion.test/authorize'),
        (connected = true),
        { ok: true }
      ),
      logout: async () => void ((connected = false), calls.logout++),
      connected: () => connected
    },
    table: () => fake.table,
    sync: {
      run: async () => (calls.run++, run()),
      writing: () => writing,
      unlinkAll: () => void calls.unlink++
    },
    lastSync: { get: () => last, set: (v) => void (last = v) },
    reset: () => void calls.reset++,
    log: () => undefined,
    now: () => clock
  }
  return {
    mobile: createMobileAccess(deps),
    calls,
    fake,
    advance: (min: number) => (clock = new Date(clock.getTime() + min * 60_000)),
    setWriting: (v: boolean) => void (writing = v),
    disconnect: () => void (connected = false)
  }
}

test('off until set up; setup syncs once; ticks sync every five minutes', async () => {
  const { mobile, calls, advance } = setup()
  expect(mobile.status()).toEqual({ state: 'off', settingUp: false })
  expect(mobile.tick()).toBeUndefined()
  await mobile.syncNow()
  await mobile.repair()
  expect(calls.run).toBe(0)
  await mobile.setup(() => undefined)
  expect(calls.run).toBe(1)
  expect(mobile.status()).toMatchObject({
    state: 'on',
    problem: null,
    lastSync: expect.any(String)
  })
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

test("an edit during a run gets its own run; the sync's own writes do not", async () => {
  let release!: () => void
  let block = false
  const { mobile, calls, setWriting } = setup(() =>
    block
      ? new Promise((r) => (release = () => r({ notices: [] })))
      : Promise.resolve({ notices: [] })
  )
  await mobile.setup(() => undefined)
  vi.useFakeTimers()
  block = true
  const running = mobile.syncNow()
  setWriting(true)
  mobile.localChanged()
  setWriting(false)
  mobile.localChanged()
  block = false
  release()
  await running
  await vi.advanceTimersByTimeAsync(5_000)
  expect(calls.run).toBe(3)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(calls.run).toBe(3)
})

test('conflict notices stay until dismissed; invalid rows show per run', async () => {
  const conflict: SyncNotice = {
    kind: 'conflict',
    title: 'T',
    field: 'due',
    kept: 'notion',
    desktop: 'a',
    notion: 'b'
  }
  const invalid: SyncNotice = { kind: 'invalid', title: 'X', reason: 'Titel fehlt' }
  let next: SyncNotice[] = [conflict, invalid]
  const { mobile } = setup(async () => ({ notices: next }))
  await mobile.setup(() => undefined)
  next = []
  await mobile.syncNow()
  expect(mobile.status()).toMatchObject({ notices: [conflict] })
  mobile.dismissNotices()
  expect(mobile.status()).toMatchObject({ notices: [] })
})

test.each([
  [new NotionAuthError('x'), 'reauth'],
  [new NotionSchemaError('x'), 'schema'],
  [new NotionLimitError('x'), 'too-many'],
  [new NotionFormatError('x'), 'format'],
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
  expect(mobile.status()).toEqual({ state: 'off', settingUp: false })
  expect(calls.reset).toBe(1)
  await mobile.setup(() => undefined)
  expect(await mobile.stop(true)).toEqual({ copyRemoved: true })
  expect(fake.dropped()).toBe(true)
})

test('stop works offline: local teardown happens even if Notion cannot remove the copy', async () => {
  const { mobile, calls, fake } = setup()
  await mobile.setup(() => undefined)
  fake.table.drop = async () => {
    throw new Error('offline')
  }
  expect(await mobile.stop(true)).toEqual({ copyRemoved: false })
  expect([calls.unlink, calls.reset, calls.logout]).toEqual([1, 1, 1])
  expect(mobile.status().state).toBe('off')
})

test('repair waits for a sync in flight instead of joining it', async () => {
  let release!: () => void
  let block = false
  const { mobile, fake, calls } = setup(() =>
    block
      ? new Promise((r) => (release = () => r({ notices: [] })))
      : Promise.resolve({ notices: [] })
  )
  await mobile.setup(() => undefined)
  let repaired = 0
  fake.table.repair = async () => void repaired++
  block = true
  const inFlight = mobile.syncNow()
  const repair = mobile.repair()
  block = false
  release()
  await Promise.all([inFlight, repair])
  expect(repaired).toBe(1)
  expect(calls.run).toBe(3)
})

test('waiting for a new login pauses ticks; stop is refused while the browser login is open', async () => {
  let fail = true
  const { mobile, calls, advance } = setup(async () => {
    if (fail) throw new NotionAuthError('x')
    return { notices: [] }
  })
  await mobile.setup(() => undefined)
  expect(mobile.status()).toMatchObject({ problem: 'reauth' })
  advance(60)
  expect(mobile.tick()).toBeUndefined()
  fail = false
  let finishLogin!: () => void
  const login = mobile.setup(() => new Promise<void>((r) => (finishLogin = r)))
  expect(await mobile.stop(true)).toEqual({ copyRemoved: false })
  finishLogin()
  await login
  expect(mobile.status()).toMatchObject({ state: 'on', problem: null })
  expect(calls.run).toBe(2)
})

test('window focus syncs sooner than the five-minute tick, but not on every focus', async () => {
  const { mobile, calls, advance } = setup()
  await mobile.setup(() => undefined)
  advance(0.25)
  expect(mobile.tick(30_000)).toBeUndefined()
  advance(0.5)
  await mobile.tick(30_000)
  expect(calls.run).toBe(2)
})

test('a failed run also starts the focus cooldown; a focus during a run waits for it', async () => {
  let fail = false
  let release: (() => void) | undefined
  const { mobile, calls, advance } = setup(() => {
    if (fail) return Promise.reject(new Error('ECONNRESET'))
    return release === undefined
      ? Promise.resolve({ notices: [] })
      : new Promise((r) => (release = () => r({ notices: [] })))
  })
  await mobile.setup(() => undefined)
  fail = true
  advance(1)
  await mobile.tick(30_000)
  expect(mobile.status()).toMatchObject({ problem: 'unavailable' })
  advance(0.25)
  expect(mobile.tick(30_000)).toBeUndefined()
  fail = false
  release = () => undefined
  advance(0.5)
  const first = mobile.tick(30_000)
  expect(mobile.tick(30_000)).toBe(first)
  release()
  await first
  expect(calls.run).toBe(3)
})
