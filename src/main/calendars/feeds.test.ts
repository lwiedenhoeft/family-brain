import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { memorySecrets } from '../test/memory-secrets'
import { createFeedStore, type FeedFetcher, type FeedStore } from './feeds'
import { FeedFetchError, type FetchResult } from './ics'

let opened: OpenResult
let clock: Date
let secrets: ReturnType<typeof memorySecrets>

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-feeds-'))
  opened = await openDatabase({
    file: join(dir, 'db'),
    migrationsFolder: join(__dirname, '../../../drizzle'),
    backupDir: join(dir, 'b')
  })
  clock = new Date('2027-12-06T09:00:00Z')
  secrets = memorySecrets()
  return () => opened.sqlite.close()
})

const ics = (...events: string[]): string =>
  `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events.map((e) => `BEGIN:VEVENT\r\n${e}\r\nEND:VEVENT\r\n`).join('')}END:VCALENDAR\r\n`
const BIO = ics('UID:bio\r\nDTSTART;VALUE=DATE:20271207\r\nSUMMARY:Biotonne')

/** Serves `body` (or throws `error`) and records the validators and auth each call carried. */
function fakeFetch(
  responses: (FetchResult | FeedFetchError)[]
): FeedFetcher & { calls: Parameters<FeedFetcher>[] } {
  const calls: Parameters<FeedFetcher>[] = []
  const fn = (async (...args: Parameters<FeedFetcher>) => {
    calls.push(args)
    // The last response repeats once the list is used up.
    const r = responses.length > 1 ? responses.shift() : responses[0]
    if (r instanceof FeedFetchError) throw r
    return r!
  }) as FeedFetcher & { calls: Parameters<FeedFetcher>[] }
  fn.calls = calls
  return fn
}

const store = (fetch: FeedFetcher): FeedStore =>
  createFeedStore({ db: opened.db, secrets, fetch, now: () => clock })
const week = (): [Date, Date] => [
  new Date('2027-12-06T00:00:00Z'),
  new Date('2027-12-13T00:00:00Z')
]

test('a feed is only saved after it answered with a calendar, and its events are cached', async () => {
  const s = store(fakeFetch([{ status: 'ok', text: BIO, etag: '"v1"' }]))
  const r = await s.add({ name: 'Müllkalender', url: 'https://abfall.example.de/k.ics' })
  expect(r).toMatchObject({
    ok: true,
    feed: {
      name: 'Müllkalender',
      host: 'abfall.example.de',
      enabled: true,
      hasAuth: false,
      lastError: null
    }
  })
  expect(s.eventsBetween(...week())).toEqual([
    {
      id: expect.any(String),
      calendarId: `ics:${r.ok && r.feed.id}`,
      title: 'Biotonne',
      start: '2027-12-07',
      end: '2027-12-08',
      allDay: true
    }
  ])
})

test.each([
  ['an unsafe URL', { name: 'X', url: 'http://abfall.example.de/k.ics' }, [], 'invalid-url'],
  ['a local address', { name: 'X', url: 'https://192.168.1.4/k.ics' }, [], 'blocked-address'],
  ['an empty name', { name: '  ', url: 'https://abfall.example.de/k.ics' }, [], 'invalid-name'],
  [
    'a login page instead of a calendar',
    { name: 'X', url: 'https://abfall.example.de/k.ics' },
    [{ status: 'ok', text: '<html>' }],
    'not-ics'
  ],
  [
    'an unreachable server',
    { name: 'X', url: 'https://abfall.example.de/k.ics' },
    [new FeedFetchError('unreachable')],
    'unreachable'
  ]
] as const)('%s is refused and nothing is stored', async (_, input, responses, reason) => {
  const fetch = fakeFetch([...responses])
  const s = store(fetch)
  expect(await s.add(input)).toEqual({ ok: false, reason })
  expect(s.list()).toEqual([])
  // Invalid input never reaches the network.
  if (reason === 'invalid-url' || reason === 'blocked-address' || reason === 'invalid-name')
    expect(fetch.calls).toHaveLength(0)
})

test('credentials are sent and kept only in the secret store', async () => {
  const fetch = fakeFetch([{ status: 'ok', text: BIO }])
  const s = store(fetch)
  const r = await s.add({
    name: 'Verein',
    url: 'https://cloud.example.org/k.ics',
    auth: { user: 'anna', pass: 'geheim' }
  })
  expect(r.ok && r.feed.hasAuth).toBe(true)
  expect(fetch.calls[0]![1].auth).toEqual({ user: 'anna', pass: 'geheim' })
  expect(secrets.map.get(`ics-feed-auth:${r.ok && r.feed.id}`)).toBe(
    JSON.stringify({ user: 'anna', pass: 'geheim' })
  )
  expect(JSON.stringify(opened.sqlite.prepare('select * from calendar_feeds').all())).not.toContain(
    'geheim'
  )
})

test('without a working keyring a protected feed is refused instead of storing the password elsewhere', async () => {
  secrets = memorySecrets(false)
  const s = store(fakeFetch([{ status: 'ok', text: BIO }]))
  expect(
    await s.add({
      name: 'Verein',
      url: 'https://cloud.example.org/k.ics',
      auth: { user: 'a', pass: 'b' }
    })
  ).toEqual({ ok: false, reason: 'encryption-unavailable' })
  expect(s.list()).toEqual([])
})

test('an outage keeps the last events and shows when the last good fetch was', async () => {
  const s = store(fakeFetch([{ status: 'ok', text: BIO }, new FeedFetchError('unreachable')]))
  const r = await s.add({ name: 'Müll', url: 'https://abfall.example.de/k.ics' })
  const firstOk = clock.toISOString()
  clock = new Date('2027-12-06T11:00:00Z')
  const after = await s.refresh(r.ok ? r.feed.id : 0)
  expect(after).toMatchObject({ lastError: 'unreachable', lastSuccessAt: firstOk })
  expect(s.eventsBetween(...week())).toHaveLength(1)
})

test('"not modified" keeps the events; validators are dropped after a day so the window moves on', async () => {
  const fetch = fakeFetch([
    { status: 'ok', text: BIO, etag: '"v1"', lastModified: 'Mon, 06 Dec 2027 09:00:00 GMT' },
    { status: 'not-modified' },
    { status: 'ok', text: BIO }
  ])
  const s = store(fetch)
  const r = await s.add({ name: 'Müll', url: 'https://abfall.example.de/k.ics' })
  const id = r.ok ? r.feed.id : 0
  clock = new Date('2027-12-06T11:00:00Z')
  expect(await s.refresh(id)).toMatchObject({ lastError: null, lastSuccessAt: clock.toISOString() })
  expect(fetch.calls[1]![1]).toMatchObject({
    etag: '"v1"',
    lastModified: 'Mon, 06 Dec 2027 09:00:00 GMT'
  })
  expect(s.eventsBetween(...week())).toHaveLength(1)
  clock = new Date('2027-12-07T12:00:00Z')
  await s.refresh(id)
  expect(fetch.calls[2]![1]).toMatchObject({ etag: null, lastModified: null })
})

test('the background refresh fetches each enabled feed at most once an hour', async () => {
  const fetch = fakeFetch([{ status: 'ok', text: BIO }])
  const s = store(fetch)
  const a = await s.add({ name: 'A', url: 'https://a.example.de/k.ics' })
  const b = await s.add({ name: 'B', url: 'https://b.example.de/k.ics' })
  s.update(b.ok ? b.feed.id : 0, { enabled: false })
  clock = new Date('2027-12-06T09:30:00Z')
  await s.refreshDue()
  expect(fetch.calls).toHaveLength(2)
  clock = new Date('2027-12-06T10:01:00Z')
  await s.refreshDue()
  expect(fetch.calls).toHaveLength(3)
  expect(fetch.calls[2]![0].host).toBe('a.example.de')
  expect(a.ok).toBe(true)
})

test('a disabled feed hides its events; renaming keeps them', async () => {
  const s = store(fakeFetch([{ status: 'ok', text: BIO }]))
  const r = await s.add({ name: 'Müll', url: 'https://abfall.example.de/k.ics' })
  const id = r.ok ? r.feed.id : 0
  expect(s.update(id, { name: 'Abfall' })).toMatchObject({ name: 'Abfall' })
  expect(s.eventsBetween(...week())).toHaveLength(1)
  s.update(id, { enabled: false })
  expect(s.eventsBetween(...week())).toEqual([])
  expect(s.hasEnabled()).toBe(false)
})

test('removing a feed deletes its events and its credentials', async () => {
  const s = store(fakeFetch([{ status: 'ok', text: BIO }]))
  const r = await s.add({
    name: 'Verein',
    url: 'https://cloud.example.org/k.ics',
    auth: { user: 'a', pass: 'b' }
  })
  const id = r.ok ? r.feed.id : 0
  s.remove(id)
  expect(s.list()).toEqual([])
  expect(opened.sqlite.prepare('select count(*) n from calendar_feed_events').get()).toEqual({
    n: 0
  })
  expect(secrets.map.has(`ics-feed-auth:${id}`)).toBe(false)
})

test('a feed removed while its refresh is in flight leaves nothing behind, and the others still refresh', async () => {
  let release!: () => void
  const calls: string[] = []
  const fetch: FeedFetcher = async (url) => {
    calls.push(url.host)
    if (calls.length === 3) await new Promise<void>((r) => (release = r))
    return { status: 'ok', text: BIO }
  }
  const s = store(fetch)
  const a = await s.add({ name: 'A', url: 'https://a.example.de/k.ics' })
  await s.add({ name: 'B', url: 'https://b.example.de/k.ics' })
  clock = new Date('2027-12-06T10:30:00Z')
  const due = s.refreshDue()
  await vi.waitFor(() => expect(calls).toHaveLength(3))
  s.remove(a.ok ? a.feed.id : 0)
  release()
  await expect(due).resolves.toBeUndefined()
  expect(calls).toEqual(['a.example.de', 'b.example.de', 'a.example.de', 'b.example.de'])
  expect(
    opened.sqlite
      .prepare('select count(*) n from calendar_feed_events where feed_id = ?')
      .get(a.ok ? a.feed.id : 0)
  ).toEqual({ n: 0 })
  expect(s.list().map((f) => f.name)).toEqual(['B'])
})

test('refreshing a feed that no longer exists answers null', async () => {
  const s = store(fakeFetch([{ status: 'ok', text: BIO }]))
  await expect(s.refresh(999)).resolves.toBeNull()
})
