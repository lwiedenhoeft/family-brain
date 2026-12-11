import { expect, test } from 'vitest'
import { loopbackLogin } from './oauth-loopback'

// Plays the browser: follows the redirect URI the flow handed to the provider.
interface FakeBrowser {
  start: (redirectUri: string, state: string) => Promise<string>
  openBrowser: (url: string) => Promise<void>
  readonly redirect: string
}

const browser = (query: (state: string) => string): FakeBrowser => {
  let redirect = ''
  return {
    start: async (redirectUri: string, state: string) => {
      redirect = redirectUri
      return `${redirectUri}?${query(state)}`
    },
    openBrowser: async (url: string) => void (await fetch(url)),
    get redirect() {
      return redirect
    }
  }
}

test('default callback path stays /callback and exchange gets code and redirect URI', async () => {
  const b = browser((s) => `code=c1&state=${s}`)
  const r = await loopbackLogin({ ...b, exchange: async (code, uri) => `${code}@${uri}` })
  expect(b.redirect).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback$/)
  expect(r).toEqual({ ok: true, value: `c1@${b.redirect}` })
})

test('custom callback path and all callback parameters reach exchange', async () => {
  const b = browser((s) => `code=c2&state=${s}&client_id=oaiapp_1&scope=openid+email`)
  const r = await loopbackLogin({
    ...b,
    callbackPath: '/auth/callback',
    exchange: async (code, _uri, params) => ({
      code,
      clientId: params.get('client_id'),
      scope: params.get('scope')
    })
  })
  expect(b.redirect).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/)
  expect(r).toEqual({
    ok: true,
    value: { code: 'c2', clientId: 'oaiapp_1', scope: 'openid email' }
  })
})

test('access_denied without a code is a cancellation', async () => {
  const b = browser((s) => `error=access_denied&state=${s}`)
  const r = await loopbackLogin({
    ...b,
    callbackPath: '/auth/callback',
    exchange: async () => 'never'
  })
  expect(r).toEqual({ ok: false, reason: 'cancelled' })
})
