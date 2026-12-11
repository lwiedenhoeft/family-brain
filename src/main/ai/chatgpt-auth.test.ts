import { createSign, generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../db'
import { createSecretStore } from '../secrets'
import { afterEach, expect, test } from 'vitest'
import { memorySecrets } from '../test/memory-secrets'
import {
  ChatGptSignedOutError,
  ChatGptUnavailableError,
  createChatGptAuth,
  verifyIdToken,
  type ChatGptAuth
} from './chatgpt-auth'
import { startFakeOpenAi, type FakeOpenAi } from './fake-openai'

let fake: FakeOpenAi
afterEach(() => fake?.close())

// The browser: follows the authorize redirect back to the app's loopback listener.
const urls: string[] = []
const browser = async (url: string): Promise<void> => {
  urls.push(url)
  const r = await fetch(url, { redirect: 'manual' })
  await fetch(r.headers.get('location')!)
}

async function setup(
  behavior: Parameters<typeof startFakeOpenAi>[0] = {},
  encryption = true
): Promise<{
  secrets: ReturnType<typeof memorySecrets>
  auth: ChatGptAuth
  advance: (ms: number) => number
}> {
  fake = await startFakeOpenAi(behavior)
  const secrets = memorySecrets(encryption)
  let now = Date.now()
  const auth = createChatGptAuth({ secrets, authOrigin: fake.origin, now: () => now })
  return { secrets, auth, advance: (ms: number) => (now += ms) }
}

test('sign-in stores an encrypted session and reports only status and email', async () => {
  const { auth, secrets } = await setup()
  expect(await auth.signIn(browser)).toEqual({ ok: true, email: 'eltern@example.org' })
  expect(auth.status()).toEqual({ connected: true, email: 'eltern@example.org' })
  expect(secrets.has('chatgpt-session')).toBe(true)
  const authorize = new URL(urls.at(-1)!)
  expect(authorize.searchParams.get('client_id')).toBe('dynamic_agent_client')
  expect(authorize.searchParams.get('agent_name_hint')).toBe('Family Brain')
  expect(authorize.searchParams.get('redirect_uri')).toMatch(
    /^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/
  )
  expect(authorize.searchParams.get('scope')).toBe(
    'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct'
  )
  expect(authorize.searchParams.get('code_challenge_method')).toBe('S256')
})

test('declining in the browser stores nothing', async () => {
  const { auth, secrets } = await setup({ deny: true })
  expect(await auth.signIn(browser)).toEqual({ ok: false, reason: 'cancelled' })
  expect(secrets.has('chatgpt-session')).toBe(false)
  expect(auth.status()).toEqual({ connected: false })
})

test('sign-in without the ChatGPT-plan permission stores no session and revokes the grant', async () => {
  const { auth, secrets } = await setup({ withoutPlanScope: true })
  expect(await auth.signIn(browser)).toEqual({ ok: false, reason: 'no-plan-scope' })
  expect(secrets.has('chatgpt-session')).toBe(false)
  expect(fake.revoked).toHaveLength(1)
})

test('without a keyring the browser never opens', async () => {
  const { auth } = await setup({}, false)
  urls.length = 0
  expect(await auth.signIn(browser)).toEqual({ ok: false, reason: 'encryption-unavailable' })
  expect(urls).toEqual([])
})

test('signing in again keeps the installation id and reuses the issued client', async () => {
  const { auth } = await setup()
  await auth.signIn(browser)
  const first = new URL(urls.at(-1)!).searchParams
  await auth.signOut()
  await auth.signIn(browser)
  const second = new URL(urls.at(-1)!).searchParams
  expect(second.get('ext_agent_host_id')).toBe(first.get('ext_agent_host_id'))
  expect(second.get('ext_agent_host_id')).toMatch(/^urn:uuid:[0-9a-f-]{36}$/)
  expect(second.get('client_id')).toMatch(/^oaiapp_/)
  expect(second.has('agent_name_hint')).toBe(false)
})

test('an expired access token is refreshed once for concurrent requests', async () => {
  const { auth, advance } = await setup()
  await auth.signIn(browser)
  const before = await auth.accessToken()
  advance(3600_000)
  const [a, b] = await Promise.all([auth.accessToken(), auth.accessToken()])
  expect(a).toBe(b)
  expect(a).not.toBe(before)
  expect(fake.refreshCount).toBe(1)
  // The rotated refresh token was stored: a second expiry refreshes again.
  advance(3600_000)
  expect(await auth.accessToken()).not.toBe(a)
  expect(fake.refreshCount).toBe(2)
})

test('a refresh rejected with invalid_grant signs out', async () => {
  const { auth, secrets, advance } = await setup()
  await auth.signIn(browser)
  fake.behavior.refreshError = 'invalid_grant'
  advance(3600_000)
  await expect(auth.accessToken()).rejects.toBeInstanceOf(ChatGptSignedOutError)
  expect(secrets.has('chatgpt-session')).toBe(false)
})

test('a network failure during refresh keeps the session', async () => {
  const { auth, secrets, advance } = await setup()
  await auth.signIn(browser)
  await fake.close()
  advance(3600_000)
  await expect(auth.accessToken()).rejects.toBeInstanceOf(ChatGptUnavailableError)
  expect(secrets.has('chatgpt-session')).toBe(true)
})

test('sign-out revokes the refresh token and forgets the session', async () => {
  const { auth, secrets } = await setup()
  await auth.signIn(browser)
  expect(await auth.signOut()).toEqual({ revoked: true })
  expect(fake.revoked).toHaveLength(1)
  expect(secrets.has('chatgpt-session')).toBe(false)
  await expect(auth.accessToken()).rejects.toBeInstanceOf(ChatGptSignedOutError)
})

test('sign-out without a connection still forgets the session locally', async () => {
  const { auth, secrets } = await setup()
  await auth.signIn(browser)
  await fake.close()
  expect(await auth.signOut()).toEqual({ revoked: false })
  expect(secrets.has('chatgpt-session')).toBe(false)
})

test('id token checks: signature, issuer, audience, nonce and expiry', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const jwks = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] }
  const now = 1_800_000_000_000
  const sign = (payload: object, key = privateKey, kid = 'k1'): string => {
    const h = Buffer.from(JSON.stringify({ alg: 'RS256', kid })).toString('base64url')
    const p = Buffer.from(JSON.stringify(payload)).toString('base64url')
    return `${h}.${p}.${createSign('RSA-SHA256').update(`${h}.${p}`).sign(key).toString('base64url')}`
  }
  const good = {
    iss: 'https://auth.openai.com',
    aud: ['oaiapp_1'],
    nonce: 'n',
    exp: now / 1000 + 60,
    sub: 'u',
    email: 'a@b.c'
  }
  const expected = { issuer: 'https://auth.openai.com', clientId: 'oaiapp_1', nonce: 'n', now }
  expect(verifyIdToken(sign(good), jwks, expected)).toMatchObject({ sub: 'u', email: 'a@b.c' })
  expect(verifyIdToken(sign(good, other.privateKey), jwks, expected)).toBeUndefined()
  expect(
    verifyIdToken(sign({ ...good, iss: 'https://evil.example' }), jwks, expected)
  ).toBeUndefined()
  expect(verifyIdToken(sign({ ...good, aud: ['oaiapp_2'] }), jwks, expected)).toBeUndefined()
  expect(verifyIdToken(sign({ ...good, nonce: 'x' }), jwks, expected)).toBeUndefined()
  expect(verifyIdToken(sign({ ...good, exp: now / 1000 - 1 }), jwks, expected)).toBeUndefined()
  expect(verifyIdToken('not.a.jwt', jwks, expected)).toBeUndefined()
})

test('no token reaches the database file in plain text', async () => {
  fake = await startFakeOpenAi()
  const dir = mkdtempSync(join(tmpdir(), 'fb-chatgpt-'))
  const file = join(dir, 'family-brain.db')
  const opened = await openDatabase({
    file,
    migrationsFolder: join(__dirname, '../../../drizzle'),
    backupDir: join(dir, 'b')
  })
  // XOR "encryption" is enough to prove the plaintext never reaches the file.
  const secrets = createSecretStore(
    opened.db,
    {
      isEncryptionAvailable: () => true,
      getSelectedStorageBackend: () => 'gnome_libsecret',
      encryptString: (v) => Buffer.from(Buffer.from(v).map((b) => b ^ 0x5a)),
      decryptString: (b) => Buffer.from(b.map((x) => x ^ 0x5a)).toString()
    },
    'linux'
  )
  const auth = createChatGptAuth({ secrets, authOrigin: fake.origin })
  await auth.signIn(browser)
  const session = JSON.parse(secrets.get('chatgpt-session')!) as Record<string, string>
  opened.sqlite.close()
  const bytes = readFileSync(file)
  for (const value of [session.accessToken, session.refreshToken, session.clientId, session.email])
    expect(bytes.includes(value)).toBe(false)
})

test('a refresh that finishes after sign-out does not bring the session back', async () => {
  const { auth, secrets, advance } = await setup()
  await auth.signIn(browser)
  advance(3600_000)
  const pending = auth.accessToken()
  const out = auth.signOut()
  await expect(pending).resolves.toBeTypeOf('string')
  await out
  expect(secrets.has('chatgpt-session')).toBe(false)
  // signOut waited for the refresh and revoked the newest refresh token, not the spent one.
  expect(fake.revokedLive).toHaveLength(1)
  await expect(auth.accessToken()).rejects.toBeInstanceOf(ChatGptSignedOutError)
})

test('a refresh answered with a broken body is "unavailable", not a crash', async () => {
  const { auth, secrets, advance } = await setup()
  await auth.signIn(browser)
  advance(3600_000)
  const broken = createChatGptAuth({
    secrets,
    authOrigin: fake.origin,
    now: () => Date.now() + 3600_000,
    fetchFn: async (url, init) =>
      String(url).endsWith('/oauth/token')
        ? new Response('<html>', { status: 200 })
        : fetch(url, init)
  })
  await expect(broken.accessToken()).rejects.toBeInstanceOf(ChatGptUnavailableError)
  expect(secrets.has('chatgpt-session')).toBe(true)
})

test('a rotated refresh token that cannot be stored ends the sign-in', async () => {
  const { auth, secrets, advance } = await setup()
  await auth.signIn(browser)
  advance(3600_000)
  const set = secrets.set
  secrets.set = () => ({ ok: false, reason: 'encryption-unavailable' })
  await expect(auth.accessToken()).rejects.toBeInstanceOf(ChatGptSignedOutError)
  secrets.set = set
  expect(secrets.has('chatgpt-session')).toBe(false)
})

test('an unreadable session counts as not connected everywhere', async () => {
  const { auth, secrets } = await setup()
  await auth.signIn(browser)
  secrets.map.set('chatgpt-session', 'not json')
  expect(auth.connected()).toBe(false)
  expect(auth.status()).toEqual({ connected: false })
})

test('forget drops a session OpenAI no longer accepts', async () => {
  const { auth, secrets } = await setup()
  await auth.signIn(browser)
  auth.forget()
  expect(secrets.has('chatgpt-session')).toBe(false)
  expect(auth.connected()).toBe(false)
})

test('id tokens with extra segments or without a key id are rejected', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const jwks = { keys: [{ ...publicKey.export({ format: 'jwk' }), alg: 'RS256' }] }
  const now = 1_800_000_000_000
  const payload = { iss: 'i', aud: ['c'], nonce: 'n', exp: now / 1000 + 60, sub: 'u' }
  const sign = (header: object): string => {
    const h = Buffer.from(JSON.stringify(header)).toString('base64url')
    const p = Buffer.from(JSON.stringify(payload)).toString('base64url')
    return `${h}.${p}.${createSign('RSA-SHA256').update(`${h}.${p}`).sign(privateKey).toString('base64url')}`
  }
  const expected = { issuer: 'i', clientId: 'c', nonce: 'n', now }
  // The JWK has no kid either: an undefined kid must not match it.
  expect(verifyIdToken(sign({ alg: 'RS256' }), jwks, expected)).toBeUndefined()
  const withKid = { keys: [{ ...jwks.keys[0], kid: 'k' }] }
  expect(verifyIdToken(sign({ alg: 'RS256', kid: 'k' }), withKid, expected)).toMatchObject({
    sub: 'u'
  })
  expect(
    verifyIdToken(`${sign({ alg: 'RS256', kid: 'k' })}.extra`, withKid, expected)
  ).toBeUndefined()
})
