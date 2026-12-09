import { expect, test } from 'vitest'
import { emailFromIdToken, loginWithGoogle, type OAuthClient } from './oauth'

const idToken = `x.${Buffer.from(JSON.stringify({ email: 'anna@example.org' })).toString('base64url')}.y`

function fakeClient(tokens: { refresh_token?: string; id_token?: string } = { refresh_token: 'r1', id_token: idToken }) {
  const calls: { code: string; codeVerifier: string; redirect_uri: string }[] = []
  let authOpts: object = {}
  const client: OAuthClient = {
    generateCodeVerifierAsync: async () => ({ codeVerifier: 'verifier', codeChallenge: 'challenge' }),
    generateAuthUrl: (opts) => {
      authOpts = opts
      return `https://accounts.example/auth?state=${opts.state}&redirect_uri=${encodeURIComponent(String(opts.redirect_uri))}`
    },
    getToken: async (opts) => {
      calls.push(opts)
      return { tokens }
    }
  }
  return { client, calls, authOpts: () => authOpts }
}

/** Plays the browser: follows the redirect with the given query. */
const browser = (query: (state: string) => string) => async (url: string) => {
  const u = new URL(url)
  const redirect = u.searchParams.get('redirect_uri')!
  await fetch(`${redirect}?${query(u.searchParams.get('state')!)}`)
}

test('successful login returns refresh token and email', async () => {
  const f = fakeClient()
  const r = await loginWithGoogle(f.client, browser((s) => `state=${s}&code=abc`))
  expect(r).toEqual({ ok: true, refreshToken: 'r1', email: 'anna@example.org' })
  expect(f.calls[0]).toMatchObject({ code: 'abc', codeVerifier: 'verifier' })
  expect(f.calls[0]!.redirect_uri).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback$/)
  expect(f.authOpts()).toMatchObject({ access_type: 'offline', prompt: 'consent', code_challenge_method: 'S256', code_challenge: 'challenge' })
})

test('wrong state is rejected without exchanging a code', async () => {
  const f = fakeClient()
  const r = await loginWithGoogle(f.client, browser(() => 'state=forged&code=abc'))
  expect(r).toEqual({ ok: false, reason: 'failed' })
  expect(f.calls).toEqual([])
})

test('user denies consent', async () => {
  const r = await loginWithGoogle(fakeClient().client, browser((s) => `state=${s}&error=access_denied`))
  expect(r).toEqual({ ok: false, reason: 'cancelled' })
})

test('times out when the browser never returns', async () => {
  const r = await loginWithGoogle(fakeClient().client, () => undefined, 50)
  expect(r).toEqual({ ok: false, reason: 'timeout' })
})

test('missing refresh token fails', async () => {
  const r = await loginWithGoogle(fakeClient({ id_token: idToken }).client, browser((s) => `state=${s}&code=abc`))
  expect(r).toEqual({ ok: false, reason: 'failed' })
})

test('server is closed after login', async () => {
  let redirect = ''
  await loginWithGoogle(fakeClient().client, async (url) => {
    redirect = new URL(url).searchParams.get('redirect_uri')!
    await browser((s) => `state=${s}&code=abc`)(url)
  })
  await expect(fetch(redirect)).rejects.toThrow()
})

test('emailFromIdToken tolerates garbage', () => {
  expect(emailFromIdToken(idToken)).toBe('anna@example.org')
  expect(emailFromIdToken('nope')).toBe('')
  expect(emailFromIdToken(null)).toBe('')
})

test('a repeated callback is ignored; the code is exchanged once', async () => {
  const f = fakeClient()
  const r = await loginWithGoogle(f.client, async (url) => {
    const u = new URL(url)
    const target = `${u.searchParams.get('redirect_uri')}?state=${u.searchParams.get('state')}&code=abc`
    const [a, b] = await Promise.all([fetch(target), fetch(target)])
    expect([a.status, b.status].sort()).toEqual([200, 404])
  })
  expect(r).toMatchObject({ ok: true })
  expect(f.calls).toHaveLength(1)
})
