import type { CalendarStatus } from '../../shared/calendar'
import type { SecretStore } from '../secrets'
import type { CalendarApi } from './calendar'

const TOKEN = 'google:refresh-token'
const EMAIL = 'google:email'

export interface AccountDeps {
  configured: boolean
  secrets: SecretStore
  /** Builds an API client from a refresh token. */
  connect: (refreshToken: string) => CalendarApi
  revoke: (refreshToken: string) => Promise<void>
}

export function createGoogleAccount(deps: AccountDeps) {
  let needsReauth = false
  let api: CalendarApi | undefined

  return {
    status(): CalendarStatus {
      if (!deps.configured) return { state: 'unconfigured' }
      const email = deps.secrets.get(EMAIL)
      if (!deps.secrets.has(TOKEN) || email === undefined) return { state: 'disconnected' }
      return needsReauth ? { state: 'reauth', email } : { state: 'connected', email }
    },

    save(refreshToken: string, email: string): { ok: true } | { ok: false; reason: 'encryption-unavailable' } {
      const r = deps.secrets.set(TOKEN, refreshToken)
      if (!r.ok) return r
      deps.secrets.set(EMAIL, email)
      needsReauth = false
      api = undefined
      return { ok: true }
    },

    async disconnect(): Promise<void> {
      const token = deps.secrets.get(TOKEN)
      deps.secrets.delete(TOKEN)
      deps.secrets.delete(EMAIL)
      api = undefined
      needsReauth = false
      // Best effort: the local token is gone either way.
      if (token) await deps.revoke(token).catch(() => undefined)
    },

    markReauth(): void {
      needsReauth = true
    },

    api(): CalendarApi | undefined {
      const token = deps.secrets.get(TOKEN)
      if (!token) return undefined
      api ??= deps.connect(token)
      return api
    }
  }
}

export type GoogleAccount = ReturnType<typeof createGoogleAccount>
