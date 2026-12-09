import { randomBytes } from 'node:crypto'
import { createServer, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { CodeChallengeMethod, GenerateAuthUrlOpts } from 'google-auth-library'

export const SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events'
]

export type LoginResult = { ok: true; refreshToken: string; email: string } | { ok: false; reason: 'cancelled' | 'timeout' | 'failed' }

/** The part of google-auth-library's OAuth2Client the login flow needs; injected so tests run without Google. */
export interface OAuthClient {
  generateCodeVerifierAsync(): Promise<{ codeVerifier: string; codeChallenge?: string }>
  generateAuthUrl(opts: GenerateAuthUrlOpts): string
  getToken(opts: { code: string; codeVerifier: string; redirect_uri: string }): Promise<{ tokens: { refresh_token?: string | null; id_token?: string | null } }>
}

const PAGE = (text: string): string =>
  `<!doctype html><meta charset="utf-8"><title>Family Brain</title><body style="font-family:sans-serif;padding:3em"><h1>${text}</h1><p>Sie können dieses Fenster schließen und zu Family Brain zurückkehren.</p></body>`

export function emailFromIdToken(idToken: string | null | undefined): string {
  try {
    const payload = JSON.parse(Buffer.from(idToken!.split('.')[1]!, 'base64url').toString('utf8')) as { email?: string }
    return payload.email ?? ''
  } catch {
    return ''
  }
}

/**
 * Desktop OAuth: loopback redirect on a random port plus PKCE. `state` guards the callback against
 * other local processes; the verifier guards the code exchange.
 */
export async function loginWithGoogle(
  client: OAuthClient,
  openBrowser: (url: string) => void | Promise<void>,
  timeoutMs = 5 * 60_000
): Promise<LoginResult> {
  const state = randomBytes(24).toString('base64url')
  const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync()

  let server: Server | undefined
  try {
    const result = await new Promise<LoginResult>((resolve) => {
      let redirectUri = ''
      // The first callback decides; repeats (reloads, other local processes) must not exchange a code twice.
      let handled = false
      const timer = setTimeout(() => resolve({ ok: false, reason: 'timeout' }), timeoutMs)
      const finish = (r: LoginResult): void => {
        clearTimeout(timer)
        resolve(r)
      }
      // Resolve only after the page is flushed: the finally below closes all connections.
      const reply = (res: ServerResponse, status: number, text: string, r: LoginResult): void => {
        res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE(text), () => finish(r))
      }

      server = createServer((req, res) => {
        let url: URL
        try {
          url = new URL(req.url ?? '/', 'http://127.0.0.1')
        } catch {
          res.writeHead(400).end()
          return
        }
        if (req.method !== 'GET' || url.pathname !== '/callback' || handled) {
          res.writeHead(404).end()
          return
        }
        handled = true
        if (url.searchParams.get('state') !== state) return reply(res, 400, 'Ungültige Anfrage', { ok: false, reason: 'failed' })
        const code = url.searchParams.get('code')
        if (!code) return reply(res, 200, 'Anmeldung abgebrochen', { ok: false, reason: 'cancelled' })
        client
          .getToken({ code, codeVerifier, redirect_uri: redirectUri })
          .then(({ tokens }) => {
            if (!tokens.refresh_token) throw new Error('No refresh token')
            reply(res, 200, 'Anmeldung erfolgreich', { ok: true, refreshToken: tokens.refresh_token, email: emailFromIdToken(tokens.id_token) })
          })
          .catch(() => reply(res, 500, 'Anmeldung fehlgeschlagen', { ok: false, reason: 'failed' }))
      })
      server.on('error', () => finish({ ok: false, reason: 'failed' }))

      server.listen(0, '127.0.0.1', () => {
        const { port } = server!.address() as AddressInfo
        redirectUri = `http://127.0.0.1:${port}/callback`
        const authUrl = client.generateAuthUrl({
          access_type: 'offline',
          // Without consent Google omits the refresh token on a repeated login.
          prompt: 'consent',
          scope: SCOPES,
          state,
          redirect_uri: redirectUri,
          code_challenge_method: 'S256' as CodeChallengeMethod,
          code_challenge: codeChallenge
        })
        void Promise.resolve(openBrowser(authUrl)).catch(() => finish({ ok: false, reason: 'failed' }))
      })
    })
    return result
  } finally {
    server?.close()
    server?.closeAllConnections?.()
  }
}
