import type { CodeChallengeMethod, GenerateAuthUrlOpts } from 'google-auth-library'
import { loopbackLogin } from '../oauth-loopback'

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

export function emailFromIdToken(idToken: string | null | undefined): string {
  try {
    const payload = JSON.parse(Buffer.from(idToken!.split('.')[1]!, 'base64url').toString('utf8')) as { email?: string }
    return payload.email ?? ''
  } catch {
    return ''
  }
}

export async function loginWithGoogle(
  client: OAuthClient,
  openBrowser: (url: string) => void | Promise<void>,
  timeoutMs = 5 * 60_000
): Promise<LoginResult> {
  const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync()
  const r = await loopbackLogin({
    openBrowser,
    timeoutMs,
    start: async (redirectUri, state) =>
      client.generateAuthUrl({
        access_type: 'offline',
        // Without consent Google omits the refresh token on a repeated login.
        prompt: 'consent',
        scope: SCOPES,
        state,
        redirect_uri: redirectUri,
        code_challenge_method: 'S256' as CodeChallengeMethod,
        code_challenge: codeChallenge
      }),
    exchange: async (code, redirectUri) => {
      const { tokens } = await client.getToken({ code, codeVerifier, redirect_uri: redirectUri })
      if (!tokens.refresh_token) throw new Error('No refresh token')
      return { refreshToken: tokens.refresh_token, email: emailFromIdToken(tokens.id_token) }
    }
  })
  return r.ok ? { ok: true, ...r.value } : r
}
