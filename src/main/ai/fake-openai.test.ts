import { afterEach, expect, test } from 'vitest'
import { startFakeOpenAi, type FakeOpenAi } from './fake-openai'

let fake: FakeOpenAi
afterEach(() => fake?.close())

const form = (body: Record<string, string>): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(body)
})

test('answers a full sign-in, refresh and revoke flow', async () => {
  fake = await startFakeOpenAi()
  const authorize = new URL('/api/accounts/authorize', fake.origin)
  authorize.search = new URLSearchParams({
    client_id: 'dynamic_agent_client',
    redirect_uri: 'http://127.0.0.1:1/auth/callback',
    state: 's',
    nonce: 'n'
  }).toString()
  const redirect = new URL(
    (await fetch(authorize, { redirect: 'manual' })).headers.get('location')!
  )
  const clientId = redirect.searchParams.get('client_id')!
  expect(clientId).toMatch(/^oaiapp_/)
  expect(redirect.searchParams.get('scope')).toContain('chatgpt.tokens.use.direct')

  const token = await (
    await fetch(
      `${fake.origin}/api/accounts/oauth/token`,
      form({
        grant_type: 'authorization_code',
        code: redirect.searchParams.get('code')!,
        client_id: clientId
      })
    )
  ).json()
  expect(token).toMatchObject({ token_type: 'Bearer', expires_in: 3600 })

  const refreshed = await (
    await fetch(
      `${fake.origin}/api/accounts/oauth/token`,
      form({ grant_type: 'refresh_token', refresh_token: token.refresh_token, client_id: clientId })
    )
  ).json()
  expect(refreshed.refresh_token).not.toBe(token.refresh_token)
  // Rotation: the old refresh token is spent.
  const reused = await fetch(
    `${fake.origin}/api/accounts/oauth/token`,
    form({ grant_type: 'refresh_token', refresh_token: token.refresh_token, client_id: clientId })
  )
  expect(reused.status).toBe(400)

  expect(
    (
      await fetch(
        `${fake.origin}/api/accounts/oauth/revoke`,
        form({ token: refreshed.refresh_token, client_id: clientId })
      )
    ).status
  ).toBe(200)
  expect(fake.revoked).toEqual([refreshed.refresh_token])
})
