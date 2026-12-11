import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { tool, jsonSchema } from 'ai'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createSettingsStore } from '../settings'
import { memorySecrets } from '../test/memory-secrets'
import { createChatGptAuth, type ChatGptAuth } from './chatgpt-auth'
import { completeText } from './complete'
import { startFakeOpenAi, type FakeOpenAi } from './fake-openai'
import { createChatGptModel, createLlm, keyName } from './index'

let fake: FakeOpenAi
let opened: OpenResult
beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-chatgpt-provider-'))
  opened = await openDatabase({
    file: join(dir, 'db'),
    migrationsFolder: join(__dirname, '../../../drizzle'),
    backupDir: join(dir, 'b')
  })
  return () => opened.sqlite.close()
})
afterEach(() => fake?.close())

const browser = async (url: string): Promise<void> => {
  const r = await fetch(url, { redirect: 'manual' })
  await fetch(r.headers.get('location')!)
}

async function setup(behavior: Parameters<typeof startFakeOpenAi>[0] = {}): Promise<{
  secrets: ReturnType<typeof memorySecrets>
  settings: ReturnType<typeof createSettingsStore>
  auth: ChatGptAuth
  llm: ReturnType<typeof createLlm>
}> {
  fake = await startFakeOpenAi(behavior)
  const secrets = memorySecrets()
  const settings = createSettingsStore(opened.db)
  const auth = createChatGptAuth({ secrets, authOrigin: fake.origin })
  const llm = createLlm(settings, secrets, undefined, undefined, {
    auth,
    baseURL: `${fake.origin}/v1`
  })
  return { secrets, settings, auth, llm }
}

test('requests use the plan route shape: store false, streaming, no system item, no forbidden fields', async () => {
  const { auth } = await setup()
  await auth.signIn(browser)
  const model = createChatGptModel(() => auth.accessToken(), 'gpt-6.2-sol', `${fake.origin}/v1`)
  const text = await completeText({
    model,
    system: 'Du bist ein Familienassistent.',
    prompt: 'Hallo',
    tools: {
      aufgabe_anlegen: tool({
        description: 'Aufgabe',
        inputSchema: jsonSchema({ type: 'object', properties: { titel: { type: 'string' } } })
      })
    },
    maxRetries: 0
  })
  expect(text).toBe('Antwort über das ChatGPT-Abo.')
  const body = fake.responsesBodies[0]!
  expect(body).toMatchObject({ store: false, stream: true, model: 'gpt-6.2-sol' })
  for (const field of [
    'max_output_tokens',
    'temperature',
    'top_p',
    'metadata',
    'user',
    'previous_response_id',
    'truncation',
    'safety_identifier'
  ])
    expect(body).not.toHaveProperty(field)
  expect((body.input as { role?: string }[]).some((i) => i.role === 'system')).toBe(false)
})

test('account identifiers never reach the model request', async () => {
  const { auth, llm, secrets } = await setup()
  await llm.chatgptSignIn(browser)
  fake.responsesBodies.length = 0
  await completeText({ model: llm.getModel('fast'), prompt: 'Was steht an?', maxRetries: 0 })
  const sent = JSON.stringify(fake.responsesBodies)
  const reg = JSON.parse(secrets.get('chatgpt-registration')!) as {
    hostId: string
    clientId: string
  }
  expect(auth.status()).toEqual({ connected: true, email: 'eltern@example.org' })
  for (const id of ['eltern@example.org', reg.hostId, reg.clientId, 'user-123'])
    expect(sent).not.toContain(id)
})

test('sign-in activates the plan only after a successful test call', async () => {
  const { llm, settings } = await setup()
  expect(await llm.chatgptSignIn(browser)).toEqual({ ok: true, email: 'eltern@example.org' })
  expect(settings.getAll().provider).toBe('chatgpt')
  expect(fake.responsesBodies).toHaveLength(1)
  expect(fake.responsesBodies[0]).not.toHaveProperty('max_output_tokens')
})

test('a free account is not activated and its sign-in is dropped', async () => {
  const { llm, settings, auth } = await setup({
    responsesError: 'subscription_sharing_user_not_eligible'
  })
  expect(await llm.chatgptSignIn(browser)).toEqual({ ok: false, reason: 'not-eligible' })
  expect(settings.getAll().provider).toBe('gemini')
  expect(auth.status()).toEqual({ connected: false })
})

test('switching away and back keeps the ChatGPT sign-in', async () => {
  const { llm, settings, secrets } = await setup()
  await llm.chatgptSignIn(browser)
  secrets.set(keyName('gemini'), 'g-key')
  expect(llm.activate('gemini')).toBe(true)
  expect(settings.getAll().provider).toBe('gemini')
  expect(llm.hasKey('chatgpt')).toBe(true)
  expect(llm.activate('chatgpt')).toBe(true)
  expect(settings.getAll().provider).toBe('chatgpt')
})

test('without a sign-in the plan cannot be activated or used', async () => {
  const { llm, settings } = await setup()
  expect(llm.activate('chatgpt')).toBe(false)
  settings.update({ provider: 'chatgpt' })
  expect(() => llm.getModel('fast')).toThrow('not signed in')
})

test('any model id gets developer instead of system messages', async () => {
  const { auth } = await setup()
  await auth.signIn(browser)
  const model = createChatGptModel(() => auth.accessToken(), 'my-custom-model', `${fake.origin}/v1`)
  await completeText({ model, system: 'Regeln', prompt: 'Hallo', maxRetries: 0 })
  const input = fake.responsesBodies.at(-1)!.input as { role?: string }[]
  expect(input.some((i) => i.role === 'system')).toBe(false)
  expect(input.some((i) => i.role === 'developer')).toBe(true)
})

test('a sign-in OpenAI no longer accepts is dropped locally', async () => {
  const { llm, auth } = await setup()
  await llm.chatgptSignIn(browser)
  fake.behavior.responsesError = 'subscription_sharing_invalid_user'
  await expect(
    completeText({ model: llm.getModel('fast'), prompt: 'x', maxRetries: 0 })
  ).rejects.toBeDefined()
  expect(auth.status()).toEqual({ connected: false })
})

test('only one sign-in runs at a time', async () => {
  const { llm } = await setup()
  let opened = 0
  const slowBrowser = async (url: string): Promise<void> => {
    opened++
    await new Promise((r) => setTimeout(r, 50))
    await browser(url)
  }
  const [a, b] = await Promise.all([llm.chatgptSignIn(slowBrowser), llm.chatgptSignIn(slowBrowser)])
  expect(opened).toBe(1)
  expect(a).toEqual(b)
})
