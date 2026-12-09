import { randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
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
      const timer = setTimeout(() => resolve({ ok: false, reason: 'timeout' }), timeoutMs)
      const finish = (r: LoginResult): void => {
        clearTimeout(timer)
        resolve(r)
      }

      server = createServer((req, res) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        if (url.pathname !== '/callback') {
          res.writeHead(404).end()
          return
        }
        if (url.searchParams.get('state') !== state) {
          res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE('Ungültige Anfrage'))
          finish({ ok: false, reason: 'failed' })
          return
        }
        const code = url.searchParams.get('code')
        if (!code) {
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE('Anmeldung abgebrochen'))
          finish({ ok: false, reason: 'cancelled' })
          return
        }
        client
          .getToken({ code, codeVerifier, redirect_uri: redirectUri })
          .then(({ tokens }) => {
            if (!tokens.refresh_token) throw new Error('No refresh token')
            res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE('Anmeldung erfolgreich'))
            finish({ ok: true, refreshToken: tokens.refresh_token, email: emailFromIdToken(tokens.id_token) })
          })
          .catch(() => {
            res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE('Anmeldung fehlgeschlagen'))
            finish({ ok: false, reason: 'failed' })
          })
      })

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
