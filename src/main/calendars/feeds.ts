import { and, eq, inArray } from 'drizzle-orm'
import type {
  EventView,
  FeedErrorReason,
  FeedInput,
  FeedResult,
  FeedView
} from '../../shared/calendar'
import type { Db } from '../db'
import { calendarFeedEvents, calendarFeeds } from '../db/schema'
import { formatError, log } from '../log'
import type { SecretStore } from '../secrets'
import {
  FeedFetchError,
  fetchIcs,
  parseIcs,
  validateFeedUrl,
  type FetchResult,
  type ParsedEvent
} from './ics'

export type FeedFetcher = (
  url: URL,
  options: {
    auth?: { user: string; pass: string }
    etag: string | null
    lastModified: string | null
  }
) => Promise<FetchResult>

const HOUR = 60 * 60_000
const DAY = 24 * HOUR
// Cached from a day back (ongoing all-day events) to 60 days ahead (briefing radar looks 45 days ahead).
const WINDOW_BACK = DAY
const WINDOW_AHEAD = 60 * DAY
const MAX_NAME = 60
const authKey = (id: number): string => `ics-feed-auth:${id}`

const startMs = (e: Pick<EventView, 'start' | 'allDay'>): number =>
  Date.parse(e.allDay ? `${e.start}T00:00:00` : e.start)
const endMs = (e: Pick<EventView, 'end' | 'allDay'>): number =>
  Date.parse(e.allDay ? `${e.end}T00:00:00` : e.end)

export interface FeedStore {
  list(): FeedView[]
  hasEnabled(): boolean
  add(input: FeedInput): Promise<FeedResult>
  update(id: number, patch: { name?: string; enabled?: boolean }): FeedView
  remove(id: number): void
  refresh(id: number): Promise<FeedView | null>
  refreshDue(): Promise<void>
  eventsBetween(from: Date, to: Date): EventView[]
}

type Loaded =
  | { status: 'not-modified' }
  | { status: 'ok'; etag?: string; lastModified?: string; events: ParsedEvent[] }

export function createFeedStore(deps: {
  db: Db
  secrets: SecretStore
  fetch?: FeedFetcher
  now?: () => Date
}): FeedStore {
  const { db, secrets } = deps
  const now = (): Date => deps.now?.() ?? new Date()
  const fetcher: FeedFetcher = deps.fetch ?? ((url, o) => fetchIcs(url, o))
  // One fetch per feed at a time: the hourly tick and a click on "Aktualisieren" must not race on the cache.
  const running = new Map<number, Promise<FeedView | null>>()

  const toView = (r: typeof calendarFeeds.$inferSelect): FeedView => ({
    id: r.id,
    name: r.name,
    host: new URL(r.url).host,
    enabled: r.enabled,
    hasAuth: secrets.has(authKey(r.id)),
    lastSuccessAt: r.lastSuccessAt,
    lastError: r.lastError as FeedErrorReason | null
  })

  const readAuth = (id: number): { user: string; pass: string } | undefined => {
    try {
      const raw = secrets.get(authKey(id))
      return raw ? (JSON.parse(raw) as { user: string; pass: string }) : undefined
    } catch {
      return undefined
    }
  }

  /** Fetches and parses; throws FeedFetchError. Validators only within a day, so the cached window keeps moving. */
  async function load(
    url: URL,
    auth: { user: string; pass: string } | undefined,
    cached?: typeof calendarFeeds.$inferSelect
  ): Promise<Loaded> {
    const fresh = cached?.lastSuccessAt && now().getTime() - Date.parse(cached.lastSuccessAt) < DAY
    const r = await fetcher(url, {
      auth,
      etag: fresh ? cached.etag : null,
      lastModified: fresh ? cached.lastModified : null
    })
    if (r.status === 'not-modified') return r
    const at = now().getTime()
    const events = parseIcs(r.text, new Date(at - WINDOW_BACK), new Date(at + WINDOW_AHEAD))
    return { ...r, events }
  }

  function storeEvents(feedId: number, events: ParsedEvent[]): void {
    db.delete(calendarFeedEvents).where(eq(calendarFeedEvents.feedId, feedId)).run()
    for (const e of events)
      db.insert(calendarFeedEvents)
        .values({ feedId, ...e })
        .run()
  }

  const exists = (id: number): boolean =>
    db
      .select({ id: calendarFeeds.id })
      .from(calendarFeeds)
      .where(eq(calendarFeeds.id, id))
      .get() !== undefined

  /** Null when the feed is gone, also when it was removed while its fetch was in flight. */
  async function doRefresh(id: number): Promise<FeedView | null> {
    const row = db.select().from(calendarFeeds).where(eq(calendarFeeds.id, id)).get()
    if (!row) return null
    const stamp = now().toISOString()
    try {
      const r = await load(new URL(row.url), readAuth(id), row)
      db.transaction(() => {
        if (!exists(id)) return
        if (r.status === 'ok') storeEvents(id, r.events)
        db.update(calendarFeeds)
          .set({
            lastFetchedAt: stamp,
            lastSuccessAt: stamp,
            lastError: null,
            ...(r.status === 'ok'
              ? { etag: r.etag ?? null, lastModified: r.lastModified ?? null }
              : {})
          })
          .where(eq(calendarFeeds.id, id))
          .run()
      })
    } catch (error) {
      // The last good events stay visible; the settings show the problem and the last good fetch.
      const reason: FeedErrorReason = error instanceof FeedFetchError ? error.reason : 'unreachable'
      db.update(calendarFeeds)
        .set({ lastFetchedAt: stamp, lastError: reason })
        .where(eq(calendarFeeds.id, id))
        .run()
    }
    const after = db.select().from(calendarFeeds).where(eq(calendarFeeds.id, id)).get()
    return after ? toView(after) : null
  }

  return {
    list: (): FeedView[] =>
      db.select().from(calendarFeeds).orderBy(calendarFeeds.id).all().map(toView),

    hasEnabled: (): boolean =>
      db
        .select({ id: calendarFeeds.id })
        .from(calendarFeeds)
        .where(eq(calendarFeeds.enabled, true))
        .get() !== undefined,

    /** Saved only after the URL answered with a calendar, so a typo never lingers as a broken subscription. */
    async add(input: FeedInput): Promise<FeedResult> {
      const name = input.name.replace(/\s+/g, ' ').trim()
      if (!name || name.length > MAX_NAME) return { ok: false, reason: 'invalid-name' }
      let url: URL
      try {
        url = validateFeedUrl(input.url)
      } catch (error) {
        return { ok: false, reason: (error as FeedFetchError).reason }
      }
      const auth = input.auth?.user || input.auth?.pass ? input.auth : undefined
      let loaded: Loaded
      try {
        loaded = await load(url, auth)
      } catch (error) {
        return { ok: false, reason: error instanceof FeedFetchError ? error.reason : 'unreachable' }
      }
      if (loaded.status !== 'ok') return { ok: false, reason: 'unreachable' }
      const stamp = now().toISOString()
      const row = db.transaction(() => {
        const r = db
          .insert(calendarFeeds)
          .values({
            name,
            url: url.href,
            createdAt: stamp,
            lastFetchedAt: stamp,
            lastSuccessAt: stamp,
            etag: loaded.etag ?? null,
            lastModified: loaded.lastModified ?? null
          })
          .returning()
          .get()
        storeEvents(r.id, loaded.events)
        return r
      })
      if (auth && !secrets.set(authKey(row.id), JSON.stringify(auth)).ok) {
        db.delete(calendarFeeds).where(eq(calendarFeeds.id, row.id)).run()
        return { ok: false, reason: 'encryption-unavailable' }
      }
      return { ok: true, feed: toView(row) }
    },

    update(id: number, patch: { name?: string; enabled?: boolean }): FeedView {
      const name = patch.name?.replace(/\s+/g, ' ').trim()
      if (name !== undefined && (!name || name.length > MAX_NAME))
        throw new Error('Invalid feed name')
      db.update(calendarFeeds)
        .set({
          ...(name !== undefined ? { name } : {}),
          ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {})
        })
        .where(eq(calendarFeeds.id, id))
        .run()
      const row = db.select().from(calendarFeeds).where(eq(calendarFeeds.id, id)).get()
      if (!row) throw new Error(`Unknown feed ${id}`)
      return toView(row)
    },

    remove(id: number): void {
      db.delete(calendarFeeds).where(eq(calendarFeeds.id, id)).run()
      secrets.delete(authKey(id))
    },

    refresh(id: number): Promise<FeedView | null> {
      if (!running.has(id))
        running.set(
          id,
          doRefresh(id).finally(() => running.delete(id))
        )
      return running.get(id)!
    },

    /** Hourly at most per enabled feed; sequential, so a slow server never piles up requests. */
    async refreshDue(): Promise<void> {
      const due = db
        .select()
        .from(calendarFeeds)
        .where(eq(calendarFeeds.enabled, true))
        .all()
        .filter((f) => !f.lastFetchedAt || now().getTime() - Date.parse(f.lastFetchedAt) >= HOUR)
      for (const f of due) {
        // One broken feed must not keep the others stale.
        await this.refresh(f.id).catch((error: unknown) =>
          log.warn(`Feed ${f.id} refresh failed: ${formatError(error)}`)
        )
      }
    },

    eventsBetween(from: Date, to: Date): EventView[] {
      const enabled = db
        .select({ id: calendarFeeds.id })
        .from(calendarFeeds)
        .where(eq(calendarFeeds.enabled, true))
        .all()
        .map((r) => r.id)
      if (enabled.length === 0) return []
      return db
        .select()
        .from(calendarFeedEvents)
        .where(and(inArray(calendarFeedEvents.feedId, enabled)))
        .all()
        .map((e) => ({
          id: `${e.feedId}-${e.id}`,
          calendarId: `ics:${e.feedId}`,
          title: e.title,
          start: e.start,
          end: e.end,
          allDay: e.allDay
        }))
        .filter((e) => endMs(e) > from.getTime() && startMs(e) < to.getTime())
        .sort((a, b) => startMs(a) - startMs(b))
    }
  }
}
