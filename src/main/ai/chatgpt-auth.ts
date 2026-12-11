import {
  createHash,
  createPublicKey,
  randomBytes,
  randomUUID,
  verify,
  type JsonWebKey
} from 'node:crypto'
import { loopbackLogin } from '../oauth-loopback'
import type { ChatGptStatus } from '../../shared/settings'
import type { SecretStore } from '../secrets'

// Pinned like PROVIDER_BASE_URLS: the tokens must never go to another host.
export const OPENAI_AUTH_ORIGIN = 'https://auth.openai.com'
export const OPENAI_API_RESOURCE = 'https://api.openai.com/v1'
const SESSION = 'chatgpt-session'
// Survives sign-out: OpenAI wants the same installation id and the issued client on every sign-in.
const REGISTRATION = 'chatgpt-registration'
const PLAN_SCOPE = 'chatgpt.tokens.use.direct'
const SCOPE = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`
// Refresh slightly early so a request never starts with a token that expires mid-stream.
const REFRESH_MARGIN_MS = 60_000
const TERMINAL_REFRESH_ERRORS = new Set([
  'invalid_grant',
  'invalid_refresh_token',
  'token_expired',
  'refresh_token_expired',
  'refresh_token_invalidated',
  'refresh_token_reused',
  'invalid_client'
])

interface Registration {
  hostId: string
  clientId?: string
}

interface Session {
  clientId: string
  accessToken: string
  refreshToken: string
  expiresAt: number
  email: string
}

export type AuthSignInResult =
  | { ok: true; email: string }
  | {
      ok: false
      reason: 'cancelled' | 'timeout' | 'failed' | 'encryption-unavailable' | 'no-plan-scope'
    }

/** No usable sign-in: never signed in, signed out, or OpenAI rejected the refresh. */
export class ChatGptSignedOutError extends Error {}
/** OpenAI could not be reached; the session is kept. */
export class ChatGptUnavailableError extends Error {}

interface IdClaims {
  sub: string
  email?: string
}

/** Checks an RS256 ID token against a JWKS; undefined when anything does not match. */
export function verifyIdToken(
  token: string,
  jwks: { keys: JsonWebKey[] },
  expected: { issuer: string; clientId: string; nonce: string; now: number }
): IdClaims | undefined {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return undefined
    const [h, p, s] = parts as [string, string, string]
    if (!h || !p || !s) return undefined
    const header = JSON.parse(Buffer.from(h, 'base64url').toString()) as {
      alg?: string
      kid?: string
    }
    // Without a kid, find() would match any key that has none either.
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return undefined
    const jwk = jwks.keys.find((k) => (k as { kid?: string }).kid === header.kid)
    if (!jwk) return undefined
    const ok = verify(
      'RSA-SHA256',
      Buffer.from(`${h}.${p}`),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(s, 'base64url')
    )
    if (!ok) return undefined
    const c = JSON.parse(Buffer.from(p, 'base64url').toString()) as {
      iss?: string
      aud?: string | string[]
      nonce?: string
      exp?: number
      sub?: string
      email?: string
    }
    const aud = Array.isArray(c.aud) ? c.aud : [c.aud]
    if (c.iss !== expected.issuer || !aud.includes(expected.clientId) || c.nonce !== expected.nonce)
      return undefined
    if (typeof c.exp !== 'number' || c.exp * 1000 <= expected.now || typeof c.sub !== 'string')
      return undefined
    return { sub: c.sub, email: c.email }
  } catch {
    return undefined
  }
}

export interface ChatGptAuthDeps {
  secrets: SecretStore
  /** Overridden only by tests and the E2E fake. */
  authOrigin?: string
  fetchFn?: typeof fetch
  now?: () => number
}

export interface ChatGptAuth {
  signIn(
    openBrowser: (url: string) => void | Promise<void>,
    timeoutMs?: number
  ): Promise<AuthSignInResult>
  status(): ChatGptStatus
  connected(): boolean
  /** A valid access token, refreshed when needed; parallel callers share one refresh. */
  accessToken(): Promise<string>
  /** Revokes at OpenAI first, then forgets locally even if OpenAI was unreachable. */
  signOut(): Promise<{ revoked: boolean }>
  /** Drops a session OpenAI no longer accepts (e.g. disconnected in ChatGPT settings); nothing to revoke. */
  forget(): void
}

/** "Sign in with ChatGPT" for open-source desktop apps: dynamic client, PKCE, loopback redirect, no client secret. */
export function createChatGptAuth({
  secrets,
  authOrigin = OPENAI_AUTH_ORIGIN,
  fetchFn = fetch,
  now = Date.now
}: ChatGptAuthDeps): ChatGptAuth {
  const read = <T>(name: string): T | undefined => {
    try {
      const raw = secrets.get(name)
      return raw ? (JSON.parse(raw) as T) : undefined
    } catch {
      // Unreadable (e.g. the keyring changed): treated like no sign-in, never as a crash.
      return undefined
    }
  }
  const tokenUrl = `${authOrigin}/api/accounts/oauth/token`
  const post = (url: string, body: Record<string, string>): Promise<Response> =>
    fetchFn(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15_000)
    })

  const save = (s: Session): boolean => secrets.set(SESSION, JSON.stringify(s)).ok
  // Bumped by sign-in, sign-out and forget: a refresh started before must not write its result over them.
  let generation = 0

  async function revoke(refreshToken: string, clientId: string): Promise<boolean> {
    try {
      return (
        await post(`${authOrigin}/api/accounts/oauth/revoke`, {
          token: refreshToken,
          token_type_hint: 'refresh_token',
          client_id: clientId
        })
      ).ok
    } catch {
      return false
    }
  }

  async function signIn(
    openBrowser: (url: string) => void | Promise<void>,
    timeoutMs?: number
  ): Promise<AuthSignInResult> {
    const reg: Registration = read<Registration>(REGISTRATION) ?? {
      hostId: `urn:uuid:${randomUUID()}`
    }
    // Persisted before the browser opens: OpenAI binds the installation id from the first attempt on.
    if (!secrets.set(REGISTRATION, JSON.stringify(reg)).ok)
      return { ok: false, reason: 'encryption-unavailable' }
    const verifier = randomBytes(32).toString('base64url')
    const nonce = randomBytes(24).toString('base64url')

    let noPlanScope = false
    const r = await loopbackLogin<Session>({
      openBrowser,
      timeoutMs,
      callbackPath: '/auth/callback',
      start: async (redirectUri, state) => {
        const q = new URLSearchParams({
          client_id: reg.clientId ?? 'dynamic_agent_client',
          ...(reg.clientId ? {} : { agent_name_hint: 'Family Brain' }),
          ext_agent_host_id: reg.hostId,
          response_type: 'code',
          redirect_uri: redirectUri,
          scope: SCOPE,
          resource: OPENAI_API_RESOURCE,
          state,
          nonce,
          code_challenge_method: 'S256',
          code_challenge: createHash('sha256').update(verifier).digest('base64url')
        })
        return `${authOrigin}/api/accounts/authorize?${q}`
      },
      exchange: async (code, redirectUri, params) => {
        const returned = params.get('client_id')
        // A different client on re-sign-in would mix two registrations.
        if (reg.clientId && returned && returned !== reg.clientId)
          throw new Error('client mismatch')
        const clientId = reg.clientId ?? returned
        if (!clientId) throw new Error('registration incomplete')
        const res = await post(tokenUrl, {
          grant_type: 'authorization_code',
          client_id: clientId,
          code,
          code_verifier: verifier,
          redirect_uri: redirectUri,
          resource: OPENAI_API_RESOURCE
        })
        if (!res.ok) throw new Error(`token ${res.status}`)
        const t = (await res.json()) as {
          access_token: string
          refresh_token: string
          id_token: string
          expires_in: number
          scope?: string
        }
        const jwksRes = await fetchFn(`${authOrigin}/.well-known/jwks.json`, {
          redirect: 'error',
          signal: AbortSignal.timeout(15_000)
        })
        if (!jwksRes.ok) throw new Error(`jwks ${jwksRes.status}`)
        const jwks = (await jwksRes.json()) as { keys: JsonWebKey[] }
        const claims = verifyIdToken(t.id_token, jwks, {
          issuer: authOrigin,
          clientId,
          nonce,
          now: now()
        })
        if (!claims) throw new Error('id token rejected')
        reg.clientId = clientId
        secrets.set(REGISTRATION, JSON.stringify(reg))
        if (!(t.scope ?? '').split(' ').includes(PLAN_SCOPE)) {
          noPlanScope = true
          await revoke(t.refresh_token, clientId)
          throw new Error('no plan scope')
        }
        return {
          clientId,
          accessToken: t.access_token,
          refreshToken: t.refresh_token,
          expiresAt: now() + t.expires_in * 1000,
          email: claims.email ?? ''
        }
      }
    })
    if (noPlanScope) return { ok: false, reason: 'no-plan-scope' }
    if (!r.ok) return r
    generation++
    if (!save(r.value)) {
      await revoke(r.value.refreshToken, r.value.clientId)
      return { ok: false, reason: 'encryption-unavailable' }
    }
    return { ok: true, email: r.value.email }
  }

  let refreshing: Promise<string> | undefined

  async function refresh(s: Session): Promise<string> {
    const startedIn = generation
    let res: Response
    try {
      res = await post(tokenUrl, {
        grant_type: 'refresh_token',
        client_id: s.clientId,
        refresh_token: s.refreshToken,
        resource: OPENAI_API_RESOURCE
      })
    } catch {
      throw new ChatGptUnavailableError('refresh failed')
    }
    if (!res.ok) {
      const error = ((await res.json().catch(() => ({}))) as { error?: string }).error
      if (res.status < 500 && error && TERMINAL_REFRESH_ERRORS.has(error)) {
        secrets.delete(SESSION)
        throw new ChatGptSignedOutError(error)
      }
      throw new ChatGptUnavailableError(`refresh ${res.status}`)
    }
    let t: { access_token: string; refresh_token?: string; expires_in: number }
    try {
      t = (await res.json()) as typeof t
    } catch {
      throw new ChatGptUnavailableError('refresh answer unreadable')
    }
    if (generation !== startedIn) throw new ChatGptSignedOutError('signed out during refresh')
    // Refresh tokens rotate: the old one is spent, so the new one must be stored before anything else.
    const stored = save({
      ...s,
      accessToken: t.access_token,
      refreshToken: t.refresh_token ?? s.refreshToken,
      expiresAt: now() + t.expires_in * 1000
    })
    if (!stored) {
      // The stored refresh token is spent; keeping it would only fail later and less clearly.
      secrets.delete(SESSION)
      throw new ChatGptSignedOutError('rotated token could not be stored')
    }
    return t.access_token
  }

  return {
    signIn,

    status(): ChatGptStatus {
      const s = read<Session>(SESSION)
      return s ? { connected: true, email: s.email } : { connected: false }
    },

    // read(), not has(): an undecryptable session must not count as connected.
    connected: (): boolean => read<Session>(SESSION) !== undefined,

    async accessToken(): Promise<string> {
      const s = read<Session>(SESSION)
      if (!s) throw new ChatGptSignedOutError('not signed in')
      if (s.expiresAt - now() > REFRESH_MARGIN_MS) return s.accessToken
      refreshing ??= refresh(s).finally(() => (refreshing = undefined))
      return refreshing
    },

    async signOut(): Promise<{ revoked: boolean }> {
      // A running refresh rotates the token; wait so the newest one is revoked, not the spent one.
      await refreshing?.catch(() => undefined)
      generation++
      const s = read<Session>(SESSION)
      if (!s) return { revoked: true }
      const revoked = await revoke(s.refreshToken, s.clientId)
      secrets.delete(SESSION)
      return { revoked }
    },

    forget(): void {
      generation++
      secrets.delete(SESSION)
    }
  }
}
