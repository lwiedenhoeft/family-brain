import { auth, discoverAuthorizationServerMetadata, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import type { OAuthClientInformationMixed, OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js'
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js'
import { loopbackLogin } from '../oauth-loopback'
import type { SecretStore } from '../secrets'

export const NOTION_MCP_URL = 'https://mcp.notion.com/mcp'
const KEY = 'notion:oauth'

// Both are optional: Notion may reject them, and mobile access then stays on with "log in again" instead of switching itself off.
interface Stored {
  client?: OAuthClientInformationMixed
  tokens?: OAuthTokens
}

export type NotionLoginResult = { ok: true } | { ok: false; reason: 'cancelled' | 'timeout' | 'failed' | 'encryption-unavailable' }

/** The stored grant no longer works; the family must log in again. */
export class NotionAuthError extends Error {}

export interface NotionAuthDeps {
  secrets: SecretStore
  /** False when secrets cannot be stored safely; checked before the browser opens so no grant is left behind. */
  canStore?: () => boolean
  serverUrl?: string
  fetchFn?: FetchLike
}

/**
 * Notion login through the OAuth server of Notion's hosted MCP service: a public client
 * (dynamic registration, PKCE, loopback redirect), so the app ships no client secret.
 */
export function createNotionAuth({ secrets, canStore = () => true, serverUrl = NOTION_MCP_URL, fetchFn }: NotionAuthDeps) {
  const load = (): Stored | undefined => {
    try {
      const raw = secrets.get(KEY)
      const s = raw ? (JSON.parse(raw) as unknown) : undefined
      return s && typeof s === 'object' ? (s as Stored) : undefined
    } catch {
      // Unreadable (e.g. the keyring changed): treated like an expired login, never as a crash.
      return undefined
    }
  }
  const save = (s: Stored): void => void secrets.set(KEY, JSON.stringify(s))

  const clientMetadata = (redirectUrl: string): OAuthClientProvider['clientMetadata'] => ({
    client_name: 'Family Brain',
    redirect_uris: [redirectUrl],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none'
  })

  /** For the MCP transport: refreshes silently, never opens a browser. */
  function sessionProvider(): OAuthClientProvider {
    // Must be set: without a redirect URL the SDK assumes a machine client and never uses the refresh token.
    const redirect = (): string => (load()?.client as { redirect_uris?: string[] } | undefined)?.redirect_uris?.[0] ?? 'http://127.0.0.1/callback'
    return {
      get redirectUrl() {
        return redirect()
      },
      get clientMetadata() {
        return clientMetadata(redirect())
      },
      clientInformation: () => load()?.client,
      tokens: () => load()?.tokens,
      // A failed save keeps the old refresh token; the next refresh then fails and asks for a new login.
      saveTokens: (tokens) => save({ ...load(), tokens }),
      redirectToAuthorization: () => {
        throw new NotionAuthError('Notion authorization expired')
      },
      saveCodeVerifier: () => undefined,
      codeVerifier: () => {
        throw new NotionAuthError('No login in progress')
      },
      // The record itself stays: it means "mobile access is on" until the family stops it.
      invalidateCredentials: (scope) => {
        const s = load() ?? {}
        if (scope === 'all' || scope === 'client') save({})
        else if (scope === 'tokens') save({ client: s.client })
      }
    }
  }

  async function login(openBrowser: (url: string) => void | Promise<void>, timeoutMs?: number): Promise<NotionLoginResult> {
    if (!canStore()) return { ok: false, reason: 'encryption-unavailable' }
    let redirectUrl = ''
    let state = ''
    let verifier = ''
    let authUrl: URL | undefined
    // Registration is per login: the redirect port changes each time and the registration names it exactly.
    let client: OAuthClientInformationMixed | undefined
    let tokens: OAuthTokens | undefined
    const provider: OAuthClientProvider = {
      get redirectUrl() {
        return redirectUrl
      },
      get clientMetadata() {
        return clientMetadata(redirectUrl)
      },
      state: () => state,
      clientInformation: () => client,
      saveClientInformation: (c) => void (client = c),
      tokens: () => tokens,
      saveTokens: (t) => void (tokens = t),
      redirectToAuthorization: (url) => void (authUrl = url),
      saveCodeVerifier: (v) => void (verifier = v),
      codeVerifier: () => verifier
    }

    const r = await loopbackLogin({
      openBrowser,
      timeoutMs,
      start: async (uri, s) => {
        redirectUrl = uri
        state = s
        if ((await auth(provider, { serverUrl, fetchFn })) !== 'REDIRECT' || !authUrl) throw new Error('No authorization URL')
        return authUrl.toString()
      },
      exchange: async (code) => {
        if ((await auth(provider, { serverUrl, authorizationCode: code, fetchFn })) !== 'AUTHORIZED' || !client || !tokens) throw new Error('Not authorized')
        return { client, tokens }
      }
    })
    if (!r.ok) return r
    const saved = secrets.set(KEY, JSON.stringify(r.value))
    if (!saved.ok) await revoke(r.value)
    return saved
  }

  /** Best effort: tells Notion to drop the grant. Only an https endpoint on Notion's own origin gets the token. */
  async function revoke(s: Stored): Promise<void> {
    const token = s.tokens?.refresh_token ?? s.tokens?.access_token
    if (!token || !s.client) return
    try {
      const origin = new URL(serverUrl).origin
      const meta = await discoverAuthorizationServerMetadata(origin, { fetchFn: (u, init) => (fetchFn ?? fetch)(u, { ...init, signal: AbortSignal.timeout(5_000) }) })
      const endpoint = (meta as { revocation_endpoint?: string } | undefined)?.revocation_endpoint
      if (!endpoint) return
      const url = new URL(endpoint)
      // The server URL is https in production; anything else could leak the token.
      if (url.origin !== origin) return
      const body = new URLSearchParams({ token, client_id: s.client.client_id })
      await (fetchFn ?? fetch)(url, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(5_000)
      })
    } catch {
      // The local grant is gone either way.
    }
  }

  return {
    login,
    sessionProvider,
    connected: (): boolean => secrets.has(KEY),

    /** Forgets the grant locally first; revoking at Notion is best effort. */
    async logout(): Promise<void> {
      const s = load()
      secrets.delete(KEY)
      if (s) await revoke(s)
    }
  }
}

export type NotionAuth = ReturnType<typeof createNotionAuth>
