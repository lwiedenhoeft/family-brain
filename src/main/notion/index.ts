import type { MobileSetupResult, MobileStatus, SyncNotice, MobileProblem } from '../../shared/mobile'
import type { NotionLoginResult } from './auth'
import { NotionAuthError } from './auth'
import type { NotionSync } from './sync'
import { NotionSchemaError, type NotionTaskTable } from './table'

const INTERVAL_MS = 5 * 60_000
const DEBOUNCE_MS = 5_000

export interface MobileAccessDeps {
  auth: { login: (openBrowser: (url: string) => void | Promise<void>) => Promise<NotionLoginResult>; logout: () => Promise<void>; connected: () => boolean }
  table: () => NotionTaskTable
  sync: NotionSync
  lastSync: { get: () => string | null; set: (iso: string | null) => void }
  log: (message: string) => void
  now?: () => Date
}

const problemOf = (error: unknown): MobileProblem =>
  error instanceof NotionAuthError ? 'reauth' : error instanceof NotionSchemaError ? 'schema' : 'unavailable'

/** Mobile access via the family's Notion: login, when to sync, and what the settings page shows. */
export function createMobileAccess(deps: MobileAccessDeps) {
  const now = (): Date => deps.now?.() ?? new Date()
  let running: Promise<void> | undefined
  let notices: SyncNotice[] = []
  let problem: MobileProblem | null = null
  let debounce: ReturnType<typeof setTimeout> | undefined

  // One run at a time: two overlapping runs would both import the same new row.
  const syncNow = (): Promise<void> =>
    (running ??= (async () => {
      try {
        notices = (await deps.sync.run()).notices
        problem = null
        deps.lastSync.set(now().toISOString())
      } catch (error) {
        problem = problemOf(error)
        deps.log(`Notion sync failed: ${String(error)}`)
      }
    })().finally(() => (running = undefined)))

  return {
    status: (): MobileStatus =>
      deps.auth.connected() ? { state: 'on', lastSync: deps.lastSync.get(), running: running !== undefined, notices, problem } : { state: 'off' },

    async setup(openBrowser: (url: string) => void | Promise<void>): Promise<MobileSetupResult> {
      const r = await deps.auth.login(openBrowser)
      if (r.ok) await syncNow()
      return r
    },

    syncNow,

    /** Scheduler tick: syncs when connected and the last run is older than five minutes. */
    tick(): Promise<void> | undefined {
      if (!deps.auth.connected() || running) return undefined
      const last = deps.lastSync.get()
      if (last && now().getTime() - Date.parse(last) < INTERVAL_MS) return undefined
      return syncNow()
    },

    /** Called after local task changes; a burst of edits becomes one run. */
    localChanged(): void {
      if (!deps.auth.connected() || running) return
      clearTimeout(debounce)
      debounce = setTimeout(() => void syncNow(), DEBOUNCE_MS)
    },

    async repair(): Promise<void> {
      await deps.table().repair()
      await syncNow()
    },

    /** Ends mobile access; the local tasks always stay. */
    async stop(removeCopy: boolean): Promise<void> {
      clearTimeout(debounce)
      await running
      if (removeCopy) await deps.table().drop()
      deps.sync.unlinkAll()
      await deps.auth.logout()
      deps.lastSync.set(null)
      notices = []
      problem = null
    }
  }
}

export type MobileAccess = ReturnType<typeof createMobileAccess>
