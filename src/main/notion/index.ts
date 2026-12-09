import type {
  MobileSetupResult,
  MobileStatus,
  MobileStopResult,
  SyncNotice,
  MobileProblem
} from '../../shared/mobile'
import type { NotionLoginResult } from './auth'
import { NotionAuthError } from './auth'
import type { NotionSync } from './sync'
import {
  NotionFormatError,
  NotionLimitError,
  NotionSchemaError,
  type NotionTaskTable
} from './table'

const INTERVAL_MS = 5 * 60_000
const DEBOUNCE_MS = 5_000

export interface MobileAccessDeps {
  auth: {
    login: (openBrowser: (url: string) => void | Promise<void>) => Promise<NotionLoginResult>
    logout: () => Promise<void>
    connected: () => boolean
  }
  table: () => NotionTaskTable
  sync: NotionSync
  lastSync: { get: () => string | null; set: (iso: string | null) => void }
  /** Forgets local Notion state on stop: the database id and the open MCP session. */
  reset: () => Promise<void> | void
  log: (message: string) => void
  now?: () => Date
}

const problemOf = (error: unknown): MobileProblem =>
  error instanceof NotionAuthError
    ? 'reauth'
    : error instanceof NotionSchemaError
      ? 'schema'
      : error instanceof NotionLimitError
        ? 'too-many'
        : error instanceof NotionFormatError
          ? 'format'
          : 'unavailable'

/** Mobile access via the family's Notion: login, when to sync, and what the settings page shows. */
export function createMobileAccess(deps: MobileAccessDeps) {
  const now = (): Date => deps.now?.() ?? new Date()
  let running: Promise<void> | undefined
  let invalid: SyncNotice[] = []
  // Conflicts resolve within one run; they stay until the family has seen and dismissed them.
  let conflicts: SyncNotice[] = []
  let problem: MobileProblem | null = null
  let debounce: ReturnType<typeof setTimeout> | undefined
  let changedWhileRunning = false
  let stopping = false
  let settingUp = false
  // Failed runs leave lastSync old; without this every window focus would retry at once.
  let lastAttempt = 0

  const active = (): boolean => deps.auth.connected() && !stopping

  // One job at a time (sync or repair): two overlapping runs would both import the same new row,
  // and two concurrent token refreshes would burn the single-use refresh token.
  const exclusive = (job: () => Promise<void>): Promise<void> => {
    if (!active()) return Promise.resolve()
    return (running ??= (async () => {
      try {
        await job()
        problem = null
      } catch (error) {
        problem = problemOf(error)
        deps.log(`Notion sync failed: ${String(error)}`)
      }
    })().finally(() => {
      running = undefined
      if (changedWhileRunning && active()) {
        changedWhileRunning = false
        schedule()
      }
    }))
  }

  const sync = async (): Promise<void> => {
    lastAttempt = now().getTime()
    const notices = (await deps.sync.run()).notices
    invalid = notices.filter((n) => n.kind === 'invalid')
    conflicts = [...conflicts, ...notices.filter((n) => n.kind === 'conflict')]
    deps.lastSync.set(now().toISOString())
  }
  const syncNow = (): Promise<void> => exclusive(sync)
  // A job that must really run (login, repair) waits for the one in flight instead of joining it.
  const drain = async (): Promise<void> => {
    while (running) await running
  }

  function schedule(): void {
    clearTimeout(debounce)
    debounce = setTimeout(() => void syncNow(), DEBOUNCE_MS)
  }

  return {
    status: (): MobileStatus =>
      deps.auth.connected()
        ? {
            state: 'on',
            lastSync: deps.lastSync.get(),
            running: running !== undefined,
            settingUp,
            notices: [...conflicts, ...invalid],
            problem
          }
        : { state: 'off', settingUp },

    async setup(openBrowser: (url: string) => void | Promise<void>): Promise<MobileSetupResult> {
      if (settingUp || stopping) return { ok: false, reason: 'failed' }
      settingUp = true
      try {
        // A failing run in flight could otherwise wipe the tokens this login is about to save.
        await drain()
        const r = await deps.auth.login(openBrowser)
        if (r.ok) await syncNow()
        return r
      } finally {
        settingUp = false
      }
    },

    syncNow,

    /** App start: sync right away instead of waiting for the next interval. */
    start: (): Promise<void> => syncNow(),

    /** Syncs when connected and the last attempt is older than `minAgeMs` (scheduler: five minutes; window focus: less). */
    tick(minAgeMs = INTERVAL_MS): Promise<void> | undefined {
      // A run in flight is returned so a caller can wait for its changes.
      if (running) return running
      // During a login, or while waiting for one, retrying only repeats the auth failure.
      if (!active() || settingUp || problem === 'reauth') return undefined
      const last = Math.max(Date.parse(deps.lastSync.get() ?? '') || 0, lastAttempt)
      if (now().getTime() - last < minAgeMs) return undefined
      return syncNow()
    },

    /** Called after local task changes; a burst of edits becomes one run, edits during a run get their own. */
    localChanged(): void {
      if (!active() || settingUp || deps.sync.writing()) return
      if (running) changedWhileRunning = true
      else schedule()
    },

    /** Restores columns and the choice of names, then syncs. */
    repair: async (): Promise<void> => {
      await drain()
      return exclusive(async () => {
        await deps.table().repair()
        await sync()
      })
    },

    dismissNotices(): void {
      conflicts = []
      invalid = []
    },

    /** Ends mobile access; the local tasks always stay, even when Notion cannot be reached. */
    async stop(removeCopy: boolean): Promise<MobileStopResult> {
      // A login still open in the browser would switch access back on after the stop.
      if (stopping || settingUp) return { copyRemoved: false }
      stopping = true
      clearTimeout(debounce)
      changedWhileRunning = false
      let copyRemoved = false
      try {
        await running
        if (removeCopy) {
          try {
            await deps.table().drop()
            copyRemoved = true
          } catch (error) {
            deps.log(`Removing the Notion copy failed: ${String(error)}`)
          }
        }
        deps.sync.unlinkAll()
        await deps.reset()
        await deps.auth.logout()
        deps.lastSync.set(null)
        invalid = []
        conflicts = []
        problem = null
      } finally {
        stopping = false
      }
      return { copyRemoved }
    },

    /** Before quitting or swapping the database: no timer may touch it afterwards. */
    dispose(): void {
      stopping = true
      changedWhileRunning = false
      clearTimeout(debounce)
    }
  }
}

export type MobileAccess = ReturnType<typeof createMobileAccess>
