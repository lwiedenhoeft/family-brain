import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, expect, test } from 'vitest'
import { memorySecrets } from '../test/memory-secrets'
import { createNotionAuth } from './auth'

interface Fake {
  url: string
  registered: { redirect_uris: string[]; token_endpoint_auth_method: string }[]
  revoked: string[]
  close: () => void
}

let fake: Fake | undefined
afterEach(() => fake?.close())

/** Minimal OAuth server shaped like mcp.notion.com: discovery, dynamic registration, PKCE-checked token, revocation. */
async function startFake(): Promise<Fake> {
  const registered: Fake['registered'] = []
  const revoked: string[] = []
  const challenges = new Map<string, string>()
  let base = ''
  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url!, base)
    const body = await new Promise<string>((r) => {
      let d = ''
      req.on('data', (c) => (d += c)).on('end', () => r(d))
    })
    const json = (status: number, v: unknown): void => void res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(v))
    if (url.pathname.startsWith('/.well-known/oauth-protected-resource')) return json(200, { resource: `${base}/mcp`, authorization_servers: [base] })
    if (url.pathname === '/.well-known/oauth-authorization-server')
      return json(200, {
        issuer: base,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        registration_endpoint: `${base}/register`,
        revocation_endpoint: `${base}/token`,
        response_types_supported: ['code'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none']
      })
    if (url.pathname === '/register') {
      const meta = JSON.parse(body)
      registered.push(meta)
      return json(201, { ...meta, client_id: `client-${registered.length}` })
    }
    if (url.pathname === '/authorize') {
      // Like a real server: only a redirect URI the client registered gets the code.
      const client = registered.find((_, i) => `client-${i + 1}` === url.searchParams.get('client_id'))
      const redirect = client?.redirect_uris.find((u: string) => u === url.searchParams.get('redirect_uri'))
      if (!redirect) return json(400, { error: 'invalid_request' })
      challenges.set('code-1', url.searchParams.get('code_challenge')!)
      const target = new URL(redirect)
      target.search = new URLSearchParams({ code: 'code-1', state: url.searchParams.get('state') ?? '' }).toString()
      res.writeHead(302, { location: target.toString() }).end()
      return
    }
    if (url.pathname === '/token') {
      const p = new URLSearchParams(body)
      if (p.get('token')) {
        revoked.push(p.get('token')!)
        return json(200, {})
      }
      const verifier = p.get('code_verifier') ?? ''
      const ok = challenges.get(p.get('code') ?? '') === createHash('sha256').update(verifier).digest('base64url')
      if (!ok) return json(400, { error: 'invalid_grant' })
      return json(200, { access_token: 'at-1', refresh_token: 'rt-1', token_type: 'Bearer', expires_in: 3600 })
    }
    res.writeHead(404).end()
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return { url: `${base}/mcp`, registered, revoked, close: () => (server.closeAllConnections(), server.close()) }
}

/** Plays the browser: follows the authorize redirect back to the loopback server. */
const browser = async (url: string): Promise<void> => void (await fetch(url))

test('login registers a public client with PKCE and stores the grant only at the end', async () => {
  fake = await startFake()
  const secrets = memorySecrets()
  const notion = createNotionAuth({ secrets, serverUrl: fake.url })
  expect(await notion.login(browser)).toEqual({ ok: true })
  expect(notion.connected()).toBe(true)
  expect(fake.registered).toHaveLength(1)
  expect(fake.registered[0]).toMatchObject({ token_endpoint_auth_method: 'none' })
  expect(fake.registered[0]!.redirect_uris[0]).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback$/)
  const stored = JSON.parse(secrets.map.get('notion:oauth')!)
  expect(stored).toMatchObject({ client: { client_id: 'client-1' }, tokens: { refresh_token: 'rt-1' } })
  expect(stored.client.client_secret).toBeUndefined()
})

test('cancelled login and missing keyring store nothing', async () => {
  fake = await startFake()
  const cancelled = memorySecrets()
  const cancel = async (url: string): Promise<void> => {
    const u = new URL(url)
    await fetch(`${u.searchParams.get('redirect_uri')}?error=access_denied&state=${u.searchParams.get('state')}`)
  }
  expect(await createNotionAuth({ secrets: cancelled, serverUrl: fake.url }).login(cancel)).toEqual({ ok: false, reason: 'cancelled' })
  expect(cancelled.map.size).toBe(0)

  // Known up front: the browser never opens, Notion never sees a registration.
  const opened: string[] = []
  const registrations = fake.registered.length
  const noKeyring = createNotionAuth({ secrets: memorySecrets(false), canStore: () => false, serverUrl: fake.url })
  expect(await noKeyring.login(async (u) => void opened.push(u))).toEqual({ ok: false, reason: 'encryption-unavailable' })
  expect(opened).toEqual([])
  expect(fake.registered).toHaveLength(registrations)
})

test('a grant that cannot be saved is revoked at Notion', async () => {
  fake = await startFake()
  const secrets = memorySecrets(false)
  expect(await createNotionAuth({ secrets, serverUrl: fake.url }).login(browser)).toEqual({ ok: false, reason: 'encryption-unavailable' })
  expect(secrets.map.size).toBe(0)
  expect(fake.revoked).toEqual(['rt-1'])
})

test('rejected tokens keep mobile access on so the family is asked to log in again', async () => {
  fake = await startFake()
  const secrets = memorySecrets()
  const notion = createNotionAuth({ secrets, serverUrl: fake.url })
  await notion.login(browser)
  const provider = notion.sessionProvider()
  await provider.invalidateCredentials!('tokens')
  expect(notion.connected()).toBe(true)
  expect(provider.tokens()).toBeUndefined()
  expect(provider.clientInformation()).toMatchObject({ client_id: 'client-1' })
})

test('an unreadable grant can still be removed', async () => {
  const secrets = memorySecrets()
  secrets.map.set('notion:oauth', 'not json')
  const notion = createNotionAuth({ secrets })
  expect(notion.sessionProvider().tokens()).toBeUndefined()
  await notion.logout()
  expect(notion.connected()).toBe(false)
})

test('logout forgets the grant and revokes the refresh token', async () => {
  fake = await startFake()
  const secrets = memorySecrets()
  const notion = createNotionAuth({ secrets, serverUrl: fake.url })
  await notion.login(browser)
  await notion.logout()
  expect(notion.connected()).toBe(false)
  expect(fake.revoked).toEqual(['rt-1'])
})

test('the session provider never opens a browser', async () => {
  const notion = createNotionAuth({ secrets: memorySecrets() })
  expect(() => notion.sessionProvider().redirectToAuthorization(new URL('https://example.org'))).toThrow('expired')
})
