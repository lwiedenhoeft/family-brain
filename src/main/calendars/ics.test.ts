import { describe, expect, test } from 'vitest'
import {
  FeedFetchError,
  fetchIcs,
  IcsFormatError,
  isBlockedAddress,
  parseIcs,
  safeLookup,
  validateFeedUrl,
  type Resolver,
  type Transport
} from './ics'

describe('feed URL', () => {
  test.each([
    'https://abfall.example.de/kalender.ics',
    'https://cloud.example.org/remote.php/dav/public-calendars/abc?export'
  ])('accepts %s', (url) => {
    expect(validateFeedUrl(url).href).toBe(new URL(url).href)
  })

  test.each([
    ['http://example.de/a.ics', 'invalid-url'],
    ['file:///etc/passwd', 'invalid-url'],
    ['webcal://example.de/a.ics', 'invalid-url'],
    ['nicht eine url', 'invalid-url'],
    // Credentials belong in the protected fields, not in a URL that is shown and logged.
    ['https://user:pw@example.de/a.ics', 'invalid-url'],
    ['https://127.0.0.1/a.ics', 'blocked-address'],
    ['https://localhost/a.ics', 'blocked-address'],
    ['https://192.168.1.10/a.ics', 'blocked-address'],
    ['https://[::1]/a.ics', 'blocked-address'],
    ['https://169.254.169.254/latest', 'blocked-address']
  ])('rejects %s (%s)', (url, reason) => {
    expect(() => validateFeedUrl(url)).toThrow(expect.objectContaining({ reason }))
  })
})

describe('address check', () => {
  test.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.0.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1'
  ])('blocks %s', (ip) => expect(isBlockedAddress(ip)).toBe(true))

  test.each(['93.184.215.14', '172.32.0.1', '8.8.8.8', '2a00:1450:4001:80b::200e'])(
    'allows %s',
    (ip) => expect(isBlockedAddress(ip)).toBe(false)
  )

  test('a host resolving to any private address is refused at connect time (DNS rebinding)', async () => {
    const lookup = safeLookup((_host, _options, cb) =>
      cb(null, [
        { address: '93.184.215.14', family: 4 },
        { address: '10.0.0.5', family: 4 }
      ])
    )
    const err = await new Promise<NodeJS.ErrnoException | null>((resolve) =>
      lookup('feed.example.de', { all: true }, (e) => resolve(e))
    )
    expect(err).toBeInstanceOf(FeedFetchError)
    expect((err as FeedFetchError).reason).toBe('blocked-address')
  })
})

/** Plays DNS and the network; the transport resolves through fetchIcs' guarded lookup, as the https agent does. */
function fakeNet(
  routes: Record<
    string,
    { status: number; headers?: Record<string, string>; body?: string; ip?: string }
  >,
  seen: { url: string; headers: Record<string, string> }[] = []
): { transport: Transport; resolve: Resolver } {
  const resolve: Resolver = (host, _options, cb) => {
    const route = Object.entries(routes).find(([url]) => new URL(url).hostname === host)?.[1]
    cb(null, [{ address: route?.ip ?? '93.184.215.14', family: 4 }])
  }
  const transport: Transport = async (url, headers, lookup) => {
    await new Promise<void>((ok, fail) =>
      lookup(url.hostname, { all: true }, (e) => (e ? fail(e) : ok()))
    )
    const route = routes[url.href]
    if (!route) throw new Error(`no route ${url.href}`)
    seen.push({ url: url.href, headers })
    const body = Buffer.from(route.body ?? '')
    return {
      status: route.status,
      headers: route.headers ?? {},
      body: (async function* () {
        yield body
      })()
    }
  }
  return { transport, resolve }
}

const ICS =
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART;VALUE=DATE:20271210\r\nSUMMARY:Bio\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'

describe('fetching', () => {
  test('follows a redirect to another public https host and returns the text with validators', async () => {
    const r = await fetchIcs(
      validateFeedUrl('https://a.example.de/k.ics'),
      {},
      {
        ...fakeNet({
          'https://a.example.de/k.ics': {
            status: 302,
            headers: { location: 'https://b.example.de/k.ics' }
          },
          'https://b.example.de/k.ics': {
            status: 200,
            headers: { etag: '"v1"', 'last-modified': 'Fri, 10 Dec 2027 08:00:00 GMT' },
            body: ICS
          }
        })
      }
    )
    expect(r).toEqual({
      status: 'ok',
      text: ICS,
      etag: '"v1"',
      lastModified: 'Fri, 10 Dec 2027 08:00:00 GMT'
    })
  })

  test('sends the validators and reports "not modified"', async () => {
    const seen: { url: string; headers: Record<string, string> }[] = []
    const r = await fetchIcs(
      validateFeedUrl('https://a.example.de/k.ics'),
      { etag: '"v1"', lastModified: 'Fri, 10 Dec 2027 08:00:00 GMT' },
      fakeNet({ 'https://a.example.de/k.ics': { status: 304 } }, seen)
    )
    expect(r).toEqual({ status: 'not-modified' })
    expect(seen[0]!.headers).toMatchObject({
      'if-none-match': '"v1"',
      'if-modified-since': 'Fri, 10 Dec 2027 08:00:00 GMT'
    })
  })

  test('basic auth goes to the feed host but never to a redirect on another host', async () => {
    const seen: { url: string; headers: Record<string, string> }[] = []
    await fetchIcs(
      validateFeedUrl('https://cloud.example.org/k.ics'),
      { auth: { user: 'anna', pass: 'geheim' } },
      {
        ...fakeNet(
          {
            'https://cloud.example.org/k.ics': {
              status: 302,
              headers: { location: 'https://cdn.example.net/k.ics' }
            },
            'https://cdn.example.net/k.ics': { status: 200, body: ICS }
          },
          seen
        )
      }
    )
    expect(seen[0]!.headers['authorization']).toBe(
      `Basic ${Buffer.from('anna:geheim').toString('base64')}`
    )
    expect(seen[1]!.headers['authorization']).toBeUndefined()
  })

  test.each([
    [
      'a redirect to plain http',
      { status: 302, headers: { location: 'http://b.example.de/k.ics' } },
      {},
      'invalid-url'
    ],
    [
      'a redirect to a private address',
      { status: 302, headers: { location: 'https://intern.example.de/k.ics' } },
      { 'https://intern.example.de/k.ics': { status: 200, body: ICS, ip: '192.168.1.2' } },
      'blocked-address'
    ],
    [
      'a redirect to localhost',
      { status: 301, headers: { location: 'https://localhost/k.ics' } },
      {},
      'blocked-address'
    ],
    ['an answer that needs a login', { status: 401 }, {}, 'auth'],
    ['a server error', { status: 503 }, {}, 'unreachable']
  ] as const)('refuses %s', async (_, first, more, reason) => {
    const err = await fetchIcs(
      validateFeedUrl('https://a.example.de/k.ics'),
      {},
      {
        ...fakeNet({ 'https://a.example.de/k.ics': first, ...more })
      }
    ).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(FeedFetchError)
    expect((err as FeedFetchError).reason).toBe(reason)
  })

  test('stops after three redirects', async () => {
    const hop = (n: number): { status: number; headers: Record<string, string> } => ({
      status: 302,
      headers: { location: `https://a.example.de/${n + 1}` }
    })
    const err = await fetchIcs(
      validateFeedUrl('https://a.example.de/0'),
      {},
      {
        ...fakeNet({
          'https://a.example.de/0': hop(0),
          'https://a.example.de/1': hop(1),
          'https://a.example.de/2': hop(2),
          'https://a.example.de/3': hop(3)
        })
      }
    ).catch((e: unknown) => e)
    expect((err as FeedFetchError).reason).toBe('unreachable')
  })

  test('a body over 5 MB is cut off, not buffered', async () => {
    const transport: Transport = async () => ({
      status: 200,
      headers: {},
      body: (async function* () {
        for (let i = 0; i < 6; i++) yield Buffer.alloc(1024 * 1024, 0x41)
      })()
    })
    const err = await fetchIcs(
      validateFeedUrl('https://a.example.de/k.ics'),
      {},
      { transport }
    ).catch((e: unknown) => e)
    expect((err as FeedFetchError).reason).toBe('too-large')
  })
})

// A response body with nothing in it.
const emptyBody = (): AsyncIterable<Buffer> => ({
  [Symbol.asyncIterator]: () => ({ next: async () => ({ done: true, value: undefined }) })
})

describe('fetching, hardened', () => {
  const recording = (): { transport: Transport; calls: string[] } => {
    const calls: string[] = []
    return {
      calls,
      transport: async (url) => {
        calls.push(url.href)
        return { status: 200, headers: {}, body: emptyBody() }
      }
    }
  }

  // Node skips the socket's lookup for IP literals, so a stored address must be checked up front.
  test.each([
    'https://127.0.0.1/k.ics',
    'https://169.254.169.254/latest',
    'http://a.example.de/k.ics'
  ])('a stored address is checked again before any request: %s', async (raw) => {
    const { transport, calls } = recording()
    const err = await fetchIcs(new URL(raw), {}, { transport }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(FeedFetchError)
    expect(calls).toEqual([])
  })

  test('a malformed redirect target is a feed error, not a crash', async () => {
    const transport: Transport = async () => ({
      status: 302,
      headers: { location: 'https://[zz/' },
      body: emptyBody()
    })
    const err = await fetchIcs(
      validateFeedUrl('https://a.example.de/k.ics'),
      {},
      { transport }
    ).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(FeedFetchError)
    expect((err as FeedFetchError).reason).toBe('unreachable')
  })

  test.each([500, 302, 304, 401])('a %i answer releases its connection', async (status) => {
    let destroyed = 0
    const body = Object.assign(emptyBody(), { destroy: () => destroyed++ })
    const transport: Transport = async (url) =>
      url.pathname === '/next'
        ? { status: 200, headers: {}, body: emptyBody() }
        : { status, headers: { location: 'https://a.example.de/next' }, body }
    await fetchIcs(validateFeedUrl('https://a.example.de/k.ics'), {}, { transport }).catch(
      () => undefined
    )
    expect(destroyed).toBe(1)
  })

  test('a server that trickles forever hits the overall deadline', async () => {
    let destroyed = false
    const body = Object.assign(
      (async function* () {
        for (;;) {
          yield Buffer.from('x')
          await new Promise((r) => setTimeout(r, 5))
        }
      })(),
      { destroy: () => (destroyed = true) }
    )
    const transport: Transport = async () => ({ status: 200, headers: {}, body })
    const err = await fetchIcs(
      validateFeedUrl('https://a.example.de/k.ics'),
      {},
      { transport, deadlineMs: 60 }
    ).catch((e: unknown) => e)
    expect((err as FeedFetchError).reason).toBe('unreachable')
    expect(destroyed).toBe(true)
  })
})

const cal = (body: string, extra = ''): string =>
  `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//test//DE\r\n${extra}${body}END:VCALENDAR\r\n`
const VTIMEZONE_BERLIN = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Berlin',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
  ''
].join('\r\n')
const range = (from: string, to: string): [Date, Date] => [new Date(from), new Date(to)]

describe('parsing', () => {
  test('all-day events keep their dates; the end is exclusive', () => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:bio\r\nDTSTART;VALUE=DATE:20271210\r\nSUMMARY:Biotonne\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:ferien\r\nDTSTART;VALUE=DATE:20271223\r\nDTEND;VALUE=DATE:20280108\r\nSUMMARY:Weihnachtsferien\r\nEND:VEVENT\r\n'
      ),
      ...range('2027-12-01T00:00:00Z', '2027-12-31T00:00:00Z')
    )
    expect(events).toEqual([
      { uid: 'bio', title: 'Biotonne', start: '2027-12-10', end: '2027-12-11', allDay: true },
      {
        uid: 'ferien',
        title: 'Weihnachtsferien',
        start: '2027-12-23',
        end: '2028-01-08',
        allDay: true
      }
    ])
  })

  test('every other Tuesday, without the excluded date', () => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:verein\r\nDTSTART:20271102T170000Z\r\nDTEND:20271102T183000Z\r\nRRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU\r\nEXDATE:20271130T170000Z\r\nSUMMARY:Training\r\nEND:VEVENT\r\n'
      ),
      ...range('2027-11-01T00:00:00Z', '2027-12-31T00:00:00Z')
    )
    expect(events.map((e) => e.start)).toEqual([
      '2027-11-02T17:00:00.000Z',
      '2027-11-16T17:00:00.000Z',
      '2027-12-14T17:00:00.000Z',
      '2027-12-28T17:00:00.000Z'
    ])
    expect(events[0]).toMatchObject({
      end: '2027-11-02T18:30:00.000Z',
      allDay: false,
      title: 'Training'
    })
  })

  test.each([
    ['with a VTIMEZONE block', VTIMEZONE_BERLIN],
    ['with a bare TZID (common in exported feeds)', '']
  ])('a weekly 10:00 Berlin event follows the DST change %s', (_, vtz) => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:turnen\r\nDTSTART;TZID=Europe/Berlin:20270323T100000\r\nDTEND;TZID=Europe/Berlin:20270323T110000\r\nRRULE:FREQ=WEEKLY;COUNT=3\r\nSUMMARY:Turnen\r\nEND:VEVENT\r\n',
        vtz
      ),
      ...range('2027-03-01T00:00:00Z', '2027-04-30T00:00:00Z')
    )
    expect(events.map((e) => e.start)).toEqual([
      '2027-03-23T09:00:00.000Z',
      '2027-03-30T08:00:00.000Z',
      '2027-04-06T08:00:00.000Z'
    ])
    expect(events[1]!.end).toBe('2027-03-30T09:00:00.000Z')
  })

  test('a moved occurrence (RECURRENCE-ID) replaces the regular one', () => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:chor\r\nDTSTART:20271101T180000Z\r\nRRULE:FREQ=WEEKLY;COUNT=3\r\nSUMMARY:Chor\r\nEND:VEVENT\r\n' +
          'BEGIN:VEVENT\r\nUID:chor\r\nRECURRENCE-ID:20271108T180000Z\r\nDTSTART:20271109T190000Z\r\nSUMMARY:Chor (verlegt)\r\nEND:VEVENT\r\n'
      ),
      ...range('2027-11-01T00:00:00Z', '2027-12-01T00:00:00Z')
    )
    expect(events.map((e) => [e.start, e.title])).toEqual([
      ['2027-11-01T18:00:00.000Z', 'Chor'],
      ['2027-11-09T19:00:00.000Z', 'Chor (verlegt)'],
      ['2027-11-15T18:00:00.000Z', 'Chor']
    ])
  })

  test('an occurrence moved past the window does not end the series early', () => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:chor\r\nDTSTART:20271101T180000Z\r\nRRULE:FREQ=WEEKLY;COUNT=4\r\nSUMMARY:Chor\r\nEND:VEVENT\r\n' +
          'BEGIN:VEVENT\r\nUID:chor\r\nRECURRENCE-ID:20271108T180000Z\r\nDTSTART:20271220T190000Z\r\nSUMMARY:Chor (verschoben)\r\nEND:VEVENT\r\n'
      ),
      ...range('2027-11-01T00:00:00Z', '2027-12-01T00:00:00Z')
    )
    expect(events.map((e) => e.start)).toEqual([
      '2027-11-01T18:00:00.000Z',
      '2027-11-15T18:00:00.000Z',
      '2027-11-22T18:00:00.000Z'
    ])
  })

  test('an occurrence moved into the window from outside it shows up', () => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:chor\r\nDTSTART:20271101T180000Z\r\nRRULE:FREQ=WEEKLY;COUNT=10\r\nSUMMARY:Chor\r\nEND:VEVENT\r\n' +
          'BEGIN:VEVENT\r\nUID:chor\r\nRECURRENCE-ID:20271213T180000Z\r\nDTSTART:20271124T190000Z\r\nSUMMARY:Chor (vorgezogen)\r\nEND:VEVENT\r\n'
      ),
      ...range('2027-11-20T00:00:00Z', '2027-12-01T00:00:00Z')
    )
    expect(events.map((e) => e.title)).toEqual(['Chor', 'Chor (vorgezogen)', 'Chor'])
  })

  test('a moved occurrence whose series is not in the feed still shows', () => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:einzeln\r\nRECURRENCE-ID:20271108T180000Z\r\nDTSTART:20271109T190000Z\r\nSUMMARY:Elternabend (verlegt)\r\nEND:VEVENT\r\n'
      ),
      ...range('2027-11-01T00:00:00Z', '2027-12-01T00:00:00Z')
    )
    expect(events.map((e) => [e.start, e.title])).toEqual([
      ['2027-11-09T19:00:00.000Z', 'Elternabend (verlegt)']
    ])
  })

  test('only the window is kept; an endless series stays bounded', () => {
    const events = parseIcs(
      cal(
        'BEGIN:VEVENT\r\nUID:taeglich\r\nDTSTART:20200101T060000Z\r\nRRULE:FREQ=DAILY\r\nSUMMARY:Täglich\r\nEND:VEVENT\r\n'
      ),
      ...range('2027-12-01T00:00:00Z', '2027-12-08T00:00:00Z')
    )
    expect(events).toHaveLength(7)
  })

  test('titles are single-line, capped and never empty', () => {
    const [e] = parseIcs(
      cal(
        `BEGIN:VEVENT\r\nUID:x\r\nDTSTART;VALUE=DATE:20271210\r\nSUMMARY:${'A'.repeat(500)}\\nZweite Zeile\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:y\r\nDTSTART;VALUE=DATE:20271211\r\nEND:VEVENT\r\n`
      ),
      ...range('2027-12-01T00:00:00Z', '2027-12-31T00:00:00Z')
    ).slice(0, 1)
    expect(e!.title.length).toBeLessThanOrEqual(200)
    expect(e!.title).not.toContain('\n')
    expect(
      parseIcs(
        cal('BEGIN:VEVENT\r\nUID:y\r\nDTSTART;VALUE=DATE:20271211\r\nEND:VEVENT\r\n'),
        ...range('2027-12-01T00:00:00Z', '2027-12-31T00:00:00Z')
      )[0]!.title
    ).toBe('(ohne Titel)')
  })

  test.each([
    ['HTML instead of a calendar', '<!doctype html><html><body>Login</body></html>'],
    ['an empty answer', ''],
    ['a vCard', 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Anna\r\nEND:VCARD\r\n'],
    ['a broken calendar', 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:kaputt\r\n']
  ])('rejects %s', (_, text) => {
    expect(() => parseIcs(text, ...range('2027-12-01T00:00:00Z', '2027-12-31T00:00:00Z'))).toThrow(
      IcsFormatError
    )
  })
})
