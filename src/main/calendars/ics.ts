import ICAL from 'ical.js'
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { request } from 'node:https'
import { BlockList, isIP } from 'node:net'
import type { FeedErrorReason } from '../../shared/calendar'

export type { FeedErrorReason }

export class FeedFetchError extends Error {
  constructor(
    readonly reason: FeedErrorReason,
    options?: ErrorOptions
  ) {
    super(`Feed ${reason}`, options)
  }
}

export class IcsFormatError extends FeedFetchError {
  constructor(options?: ErrorOptions) {
    super('not-ics', options)
  }
}

export const MAX_FEED_BYTES = 5 * 1024 * 1024
const MAX_REDIRECTS = 3
const TIMEOUT_MS = 15_000
const DEADLINE_MS = 30_000

// Everything a home network, a cloud metadata service or the machine itself answers on.
const blocked = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4]
] as const)
  blocked.addSubnet(net, prefix, 'ipv4')
for (const [net, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001:db8::', 32],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8]
] as const)
  blocked.addSubnet(net, prefix, 'ipv6')

/** IPv4-mapped IPv6 (`::ffff:127.0.0.1`, `::ffff:7f00:1`) is checked as the IPv4 address it reaches. */
function mappedIpv4(ip: string): string | undefined {
  const m = ip.toLowerCase().match(/^::ffff:(?:0:)?(.+)$/)
  if (!m) return undefined
  if (isIP(m[1]!) === 4) return m[1]
  const hex = m[1]!.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
  if (!hex) return undefined
  const n = (parseInt(hex[1]!, 16) << 16) | parseInt(hex[2]!, 16)
  return [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')
}

export function isBlockedAddress(ip: string): boolean {
  const v4 = mappedIpv4(ip)
  if (v4) return blocked.check(v4, 'ipv4')
  const family = isIP(ip)
  if (family === 0) return true
  return blocked.check(ip, family === 4 ? 'ipv4' : 'ipv6')
}

/** Only https, no credentials in the URL, no local or private address written out. */
export function validateFeedUrl(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new FeedFetchError('invalid-url')
  }
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new FeedFetchError('invalid-url')
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local'))
    throw new FeedFetchError('blocked-address')
  if (isIP(host) && isBlockedAddress(host)) throw new FeedFetchError('blocked-address')
  return url
}

export type Resolver = (
  hostname: string,
  options: { all: true },
  callback: (error: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void
) => void

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number
) => void
export type GuardedLookup = (
  hostname: string,
  options: { all?: boolean; family?: number },
  callback: LookupCallback
) => void

const dnsResolve: Resolver = (hostname, options, callback) => dnsLookup(hostname, options, callback)

/**
 * The address check runs inside the socket's own lookup, so the IP that is checked is the IP that is
 * connected to: a host that resolves differently on a second lookup (DNS rebinding) gains nothing.
 */
export function safeLookup(resolve: Resolver): GuardedLookup {
  return (hostname, options, callback) =>
    resolve(hostname, { all: true }, (error, addresses) => {
      if (error) return callback(error, [])
      const usable = addresses.filter((a) => !options.family || a.family === options.family)
      if (usable.length === 0)
        return callback(
          Object.assign(new Error(`No address for ${hostname}`), { code: 'ENOTFOUND' }),
          []
        )
      // One private answer is enough to refuse: the agent might pick it.
      if (usable.some((a) => isBlockedAddress(a.address)))
        return callback(new FeedFetchError('blocked-address'), [])
      if (options.all) return callback(null, usable)
      callback(null, usable[0]!.address, usable[0]!.family)
    })
}

export interface TransportResponse {
  status: number
  headers: Record<string, string | string[] | undefined>
  body: AsyncIterable<Buffer>
}
export type Transport = (
  url: URL,
  headers: Record<string, string>,
  lookup: GuardedLookup,
  signal?: AbortSignal
) => Promise<TransportResponse>

const httpsTransport: Transport = (url, headers, lookup, signal) =>
  new Promise((resolve, reject) => {
    const req = request(
      url,
      { method: 'GET', headers, lookup: lookup as never, timeout: TIMEOUT_MS, signal },
      (res) => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: res })
    )
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
    req.end()
  })

const header = (h: TransportResponse['headers'], name: string): string | undefined => {
  const v = h[name]
  return Array.isArray(v) ? v[0] : v
}

export type FetchResult =
  { status: 'ok'; text: string; etag?: string; lastModified?: string } | { status: 'not-modified' }

export async function fetchIcs(
  url: URL,
  options: {
    auth?: { user: string; pass: string }
    etag?: string | null
    lastModified?: string | null
  },
  deps: { transport?: Transport; resolve?: Resolver; deadlineMs?: number } = {}
): Promise<FetchResult> {
  const transport = deps.transport ?? httpsTransport
  const lookup = safeLookup(deps.resolve ?? dnsResolve)
  // Node skips the socket's lookup for IP literals; a stored (or restored) address is checked here.
  const start = validateFeedUrl(url.href)
  const controller = new AbortController()
  let open: TransportResponse | undefined
  let timer: NodeJS.Timeout | undefined
  // The request timeout only covers idle sockets; a server trickling bytes needs an overall limit.
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      release(open)
      reject(new FeedFetchError('unreachable', { cause: new Error('deadline') }))
    }, deps.deadlineMs ?? DEADLINE_MS)
  })
  try {
    return await Promise.race([
      fetchHops(start, options, transport, lookup, controller.signal, (r) => (open = r)),
      deadline
    ])
  } finally {
    clearTimeout(timer)
  }
}

const release = (res: TransportResponse | undefined): void =>
  (res?.body as { destroy?: () => void } | undefined)?.destroy?.()

async function fetchHops(
  url: URL,
  options: Parameters<typeof fetchIcs>[1],
  transport: Transport,
  lookup: GuardedLookup,
  signal: AbortSignal,
  track: (res: TransportResponse) => void
): Promise<FetchResult> {
  let current = url
  for (let hop = 0; ; hop++) {
    const headers: Record<string, string> = {
      accept: 'text/calendar, */*;q=0.5',
      'user-agent': 'FamilyBrain'
    }
    if (options.etag) headers['if-none-match'] = options.etag
    if (options.lastModified) headers['if-modified-since'] = options.lastModified
    // Credentials are for the host the family entered; a redirect elsewhere must not receive them.
    if (options.auth && current.host === url.host)
      headers['authorization'] =
        `Basic ${Buffer.from(`${options.auth.user}:${options.auth.pass}`).toString('base64')}`
    let res: TransportResponse
    try {
      res = await transport(current, headers, lookup, signal)
    } catch (error) {
      throw error instanceof FeedFetchError
        ? error
        : new FeedFetchError('unreachable', { cause: error })
    }
    track(res)
    if (res.status !== 200) {
      // Unread bodies would keep the keep-alive socket busy until the server gives up.
      release(res)
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const location = header(res.headers, 'location')
        if (hop >= MAX_REDIRECTS || !location) throw new FeedFetchError('unreachable')
        let next: URL
        try {
          next = new URL(location, current)
        } catch (error) {
          throw new FeedFetchError('unreachable', { cause: error })
        }
        current = validateFeedUrl(next.href)
        continue
      }
      if (res.status === 304) return { status: 'not-modified' }
      if (res.status === 401 || res.status === 403) throw new FeedFetchError('auth')
      throw new FeedFetchError('unreachable', { cause: new Error(`HTTP ${res.status}`) })
    }
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of res.body) {
      size += chunk.length
      if (size > MAX_FEED_BYTES) {
        release(res)
        throw new FeedFetchError('too-large')
      }
      chunks.push(chunk)
    }
    return {
      status: 'ok',
      text: Buffer.concat(chunks).toString('utf8'),
      etag: header(res.headers, 'etag'),
      lastModified: header(res.headers, 'last-modified')
    }
  }
}

export interface ParsedEvent {
  uid: string
  title: string
  /** ISO instant (UTC), or `YYYY-MM-DD` when allDay. */
  start: string
  /** Exclusive end, same format as start. */
  end: string
  allDay: boolean
}

const MAX_ITERATIONS = 50_000
const MAX_EVENTS = 3_000
const MAX_TITLE = 200

const formatters = new Map<string, Intl.DateTimeFormat>()
function zoneFormatter(tz: string): Intl.DateTimeFormat | undefined {
  if (!formatters.has(tz)) {
    try {
      formatters.set(
        tz,
        new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          hourCycle: 'h23',
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
          hour: 'numeric',
          minute: 'numeric',
          second: 'numeric'
        })
      )
    } catch {
      return undefined
    }
  }
  return formatters.get(tz)
}

function offsetMs(utc: number, f: Intl.DateTimeFormat): number {
  const p = Object.fromEntries(f.formatToParts(new Date(utc)).map((x) => [x.type, Number(x.value)]))
  return (
    Date.UTC(p['year']!, p['month']! - 1, p['day']!, p['hour']!, p['minute']!, p['second']!) - utc
  )
}

/** Wall-clock time in an IANA zone to an instant; exported feeds often name a TZID without defining it. */
function zonedToUtc(t: ICAL.Time, f: Intl.DateTimeFormat): Date {
  const wall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second)
  const first = wall - offsetMs(wall, f)
  return new Date(wall - offsetMs(first, f))
}

function instant(t: ICAL.Time, tzid: string | undefined): Date {
  const floating = !t.zone || t.zone.tzid === 'floating'
  const f = floating && tzid ? zoneFormatter(tzid) : undefined
  return f ? zonedToUtc(t, f) : t.toJSDate()
}

const day = (t: ICAL.Time): string => t.toString().slice(0, 10)
const addDay = (d: string): string => {
  const x = new Date(`${d}T12:00:00Z`)
  x.setUTCDate(x.getUTCDate() + 1)
  return x.toISOString().slice(0, 10)
}
const cleanTitle = (s: unknown): string =>
  (typeof s === 'string' ? s : '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE) || '(ohne Titel)'

/** Expands a calendar into the occurrences overlapping [from, to), sorted by start. */
export function parseIcs(text: string, from: Date, to: Date): ParsedEvent[] {
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) throw new IcsFormatError()
  let root: ICAL.Component
  try {
    root = new ICAL.Component(ICAL.parse(text) as unknown[])
  } catch (error) {
    throw new IcsFormatError({ cause: error })
  }
  if (root.name !== 'vcalendar') throw new IcsFormatError()

  // TimezoneService is global: register this feed's zones for the expansion only, then remove them again.
  const registered: string[] = []
  for (const vtz of root.getAllSubcomponents('vtimezone')) {
    const tzid = String(vtz.getFirstPropertyValue('tzid') ?? '')
    if (tzid && !ICAL.TimezoneService.has(tzid)) {
      ICAL.TimezoneService.register(vtz)
      registered.push(tzid)
    }
  }
  try {
    const out: ParsedEvent[] = []
    const vevents = root.getAllSubcomponents('vevent')
    const overrides = vevents.filter((v) => v.hasProperty('recurrence-id'))
    const add = (item: ICAL.Event, start: ICAL.Time, end: ICAL.Time): void => {
      if (
        String(item.component.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED'
      )
        return
      const uid = item.uid || 'ohne-uid'
      const title = cleanTitle(item.summary)
      if (start.isDate) {
        const s = day(start)
        const e = end.isDate && day(end) > s ? day(end) : addDay(s)
        if (
          Date.parse(`${e}T00:00:00`) > from.getTime() &&
          Date.parse(`${s}T00:00:00`) < to.getTime()
        )
          out.push({ uid, title, start: s, end: e, allDay: true })
        return
      }
      const tzid = (p: string): string | undefined => {
        const v = item.component.getFirstProperty(p)?.getParameter('tzid')
        return typeof v === 'string' ? v : undefined
      }
      const s = instant(start, tzid('dtstart'))
      let e = instant(end, tzid('dtend') ?? tzid('dtstart'))
      if (e < s) e = s
      if (e.getTime() > from.getTime() && s.getTime() < to.getTime())
        out.push({ uid, title, start: s.toISOString(), end: e.toISOString(), allDay: false })
    }

    const masters = vevents.filter((v) => !v.hasProperty('recurrence-id'))
    const masterUids = new Set(masters.map((m) => m.getFirstPropertyValue('uid')))
    for (const component of masters) {
      const event = new ICAL.Event(component)
      const own = overrides.filter((o) => o.getFirstPropertyValue('uid') === event.uid)
      for (const o of own) event.relateException(o)
      if (!event.isRecurring()) {
        add(event, event.startDate, event.endDate)
        continue
      }
      const startZone = component.getFirstProperty('dtstart')?.getParameter('tzid')
      const visited = new Set<string>()
      const it = event.iterator()
      for (
        let t = it.next(), n = 0;
        t && n < MAX_ITERATIONS && out.length < MAX_EVENTS;
        t = it.next(), n++
      ) {
        // The series cursor runs in order; a single occurrence moved later must not stop it.
        if (
          t.isDate
            ? Date.parse(`${day(t)}T00:00:00`) >= to.getTime()
            : instant(t, typeof startZone === 'string' ? startZone : undefined).getTime() -
                86_400_000 >
              to.getTime()
        )
          break
        visited.add(t.toString())
        const d = event.getOccurrenceDetails(t)
        add(d.item, d.startDate, d.endDate)
      }
      // Occurrences from beyond the window can be moved into it.
      for (const o of own) {
        const moved = new ICAL.Event(o)
        if (!visited.has(moved.recurrenceId.toString())) add(moved, moved.startDate, moved.endDate)
      }
    }
    // Feeds sometimes export only the moved instance of a series.
    for (const o of overrides.filter((v) => !masterUids.has(v.getFirstPropertyValue('uid')))) {
      const moved = new ICAL.Event(o)
      add(moved, moved.startDate, moved.endDate)
    }
    return out
      .slice(0, MAX_EVENTS)
      .sort(
        (a, b) =>
          Date.parse(a.allDay ? `${a.start}T00:00:00` : a.start) -
          Date.parse(b.allDay ? `${b.start}T00:00:00` : b.start)
      )
  } catch (error) {
    throw error instanceof IcsFormatError ? error : new IcsFormatError({ cause: error })
  } finally {
    for (const tzid of registered) ICAL.TimezoneService.remove(tzid)
  }
}
