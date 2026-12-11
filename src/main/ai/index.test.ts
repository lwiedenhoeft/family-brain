import { MockLanguageModelV4 } from 'ai/test'
import { APICallError, generateText } from 'ai'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import { openDatabase, type OpenResult } from '../db'
import { createSecretStore, type Crypto } from '../secrets'
import { createSettingsStore } from '../settings'
import { createLlm, createProviderModel, keyName, type ModelFactory } from './index'

const crypto = (available = true): Crypto => ({
  isEncryptionAvailable: () => available,
  getSelectedStorageBackend: () => 'gnome_libsecret',
  encryptString: (s) => Buffer.from(s),
  decryptString: (b) => b.toString()
})

const okModel = () =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text', text: 'p' }],
      finishReason: { unified: 'stop', raw: 'stop' },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 }
      },
      warnings: []
    })
  })

const failingModel = (statusCode: number) =>
  new MockLanguageModelV4({
    doGenerate: async () => {
      throw new APICallError({ message: 'x', url: 'u', requestBodyValues: {}, statusCode })
    }
  })

let opened: OpenResult
beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-llm-'))
  opened = await openDatabase({
    file: join(dir, 'db'),
    migrationsFolder: join(__dirname, '../../../drizzle'),
    backupDir: join(dir, 'b')
  })
  return () => opened.sqlite.close()
})

function setup(factory: ModelFactory, encryption = true) {
  const settings = createSettingsStore(opened.db)
  const secrets = createSecretStore(opened.db, crypto(encryption), 'linux')
  return { settings, secrets, llm: createLlm(settings, secrets, factory) }
}

test('valid key is saved and provider activated', async () => {
  const { llm, settings, secrets } = setup(() => okModel())
  expect(await llm.testAndSaveKey('openai', 'sk-1')).toEqual({ ok: true })
  expect(secrets.get(keyName('openai'))).toBe('sk-1')
  expect(settings.getAll().provider).toBe('openai')
})

test('rejected key is not saved', async () => {
  const { llm, secrets, settings } = setup(() => failingModel(401))
  expect(await llm.testAndSaveKey('openai', 'bad')).toEqual({ ok: false, reason: 'invalid-key' })
  expect(secrets.has(keyName('openai'))).toBe(false)
  expect(settings.getAll().provider).toBe('gemini')
})

test('no encryption → nothing saved', async () => {
  const { llm, secrets } = setup(() => okModel(), false)
  expect(await llm.testAndSaveKey('gemini', 'k')).toEqual({
    ok: false,
    reason: 'encryption-unavailable'
  })
  expect(secrets.has(keyName('gemini'))).toBe(false)
})

test('quota error is not retried', async () => {
  let calls = 0
  const { llm } = setup(() => {
    calls++
    return failingModel(429)
  })
  expect(await llm.testAndSaveKey('gemini', 'k')).toEqual({ ok: false, reason: 'quota' })
  expect(calls).toBe(1)
})

test('getModel uses default or overridden model id', async () => {
  const seen: string[] = []
  const { llm, settings, secrets } = setup((_p, _k, id) => {
    seen.push(id)
    return okModel()
  })
  secrets.set(keyName('gemini'), 'k')
  llm.getModel('reasoning')
  settings.update({
    models: { ...DEFAULT_SETTINGS.models, gemini: { fast: '', reasoning: 'gemini-custom' } }
  })
  llm.getModel('reasoning')
  expect(seen).toEqual(['gemini-pro-latest', 'gemini-custom'])
})

test('keys survive provider switch', async () => {
  const { llm } = setup(() => okModel())
  await llm.testAndSaveKey('gemini', 'g')
  await llm.testAndSaveKey('openai', 'o')
  expect(llm.hasKey('gemini')).toBe(true)
})

test('activate switches only to providers with a stored key', async () => {
  const { llm, settings } = setup(() => okModel())
  await llm.testAndSaveKey('gemini', 'g')
  await llm.testAndSaveKey('openai', 'o')
  expect(llm.activate('gemini')).toBe(true)
  expect(settings.getAll().provider).toBe('gemini')
  expect(llm.activate('anthropic')).toBe(false)
  expect(settings.getAll().provider).toBe('gemini')
})

test('key test asks for at least 16 output tokens', async () => {
  let maxOutputTokens: number | undefined
  const { llm } = setup(
    () =>
      new MockLanguageModelV4({
        doGenerate: async (options) => {
          maxOutputTokens = options.maxOutputTokens
          return okModel().doGenerate(options)
        }
      })
  )
  await llm.testAndSaveKey('openai', 'k')
  expect(maxOutputTokens).toBeGreaterThanOrEqual(16)
})

test('a provider that does not answer ends as unavailable, not an endless wait', async () => {
  const hanging = () =>
    new MockLanguageModelV4({
      doGenerate: ({ abortSignal }) =>
        new Promise((_, reject) =>
          abortSignal?.addEventListener('abort', () => reject(abortSignal.reason))
        )
    })
  const settings = createSettingsStore(opened.db)
  const llm = createLlm(settings, createSecretStore(opened.db, crypto(), 'linux'), hanging, 20)
  expect(await llm.testAndSaveKey('openai', 'sk-1')).toEqual({ ok: false, reason: 'unavailable' })
})

test('Gemini is tested with minimal thinking; a model without that option still passes', async () => {
  const seen: unknown[] = []
  const strict = () =>
    new MockLanguageModelV4({
      doGenerate: async (options) => {
        seen.push(options.providerOptions)
        if (options.providerOptions)
          throw new APICallError({
            message: 'thinking level not supported',
            url: 'u',
            requestBodyValues: {},
            statusCode: 400
          })
        return (await okModel().doGenerate(options)) as never
      }
    })
  const { llm } = setup(strict)
  expect(await llm.testAndSaveKey('gemini', 'g-1')).toEqual({ ok: true })
  expect(seen).toEqual([{ google: { thinkingConfig: { thinkingLevel: 'minimal' } } }, undefined])
})

test('a rejected Gemini key is not tried a second time', async () => {
  let calls = 0
  const { llm } = setup(
    () =>
      new MockLanguageModelV4({
        doGenerate: async () => (
          calls++,
          Promise.reject(
            new APICallError({
              message: 'API_KEY_INVALID',
              url: 'u',
              requestBodyValues: {},
              statusCode: 400
            })
          )
        )
      })
  )
  expect(await llm.testAndSaveKey('gemini', 'bad')).toEqual({ ok: false, reason: 'invalid-key' })
  expect(calls).toBe(1)
})

test('Gemini: only a 400 gets the plain ping; a wrong model name (404) is not tried twice', async () => {
  let calls = 0
  const { llm } = setup(
    () =>
      new MockLanguageModelV4({
        doGenerate: async () => (
          calls++,
          Promise.reject(
            new APICallError({
              message: 'not found',
              url: 'u',
              requestBodyValues: {},
              statusCode: 404
            })
          )
        )
      })
  )
  expect(await llm.testAndSaveKey('gemini', 'g-1')).toEqual({ ok: false, reason: 'unknown' })
  expect(calls).toBe(1)
})

test('the fallback ping shares the deadline of the first', async () => {
  const signals: (AbortSignal | undefined)[] = []
  const model = () =>
    new MockLanguageModelV4({
      doGenerate: async (options) => {
        signals.push(options.abortSignal)
        if (signals.length === 1)
          throw new APICallError({
            message: 'bad option',
            url: 'u',
            requestBodyValues: {},
            statusCode: 400
          })
        return (await okModel().doGenerate(options)) as never
      }
    })
  const { llm } = setup(model)
  expect(await llm.testAndSaveKey('gemini', 'g-1')).toEqual({ ok: true })
  expect(signals[0]).toBeInstanceOf(AbortSignal)
  expect(signals[0]).toBe(signals[1])
})

test('the API key only goes to the official endpoints, whatever *_BASE_URL says', async () => {
  const { vi } = await import('vitest')
  vi.stubEnv('ANTHROPIC_BASE_URL', 'https://elsewhere.example/v1')
  vi.stubEnv('OPENAI_BASE_URL', 'https://elsewhere.example/v1')
  const urls: string[] = []
  vi.stubGlobal('fetch', async (url: string) => (urls.push(String(url)), new Response('{}', { status: 500 })))
  for (const provider of ['anthropic', 'openai'] as const) {
    await generateText({ model: createProviderModel(provider, 'k', 'm'), prompt: 'p', maxRetries: 0 }).catch(() => undefined)
  }
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  expect(urls.map((u) => new URL(u).host)).toEqual(['api.anthropic.com', 'api.openai.com'])
})

test('anthropic key test does not request prompt caching', async () => {
  let seen: unknown
  const model = (): MockLanguageModelV4 =>
    new MockLanguageModelV4({
      doGenerate: async (options) => {
        seen = options.providerOptions
        return (await okModel().doGenerate(options)) as never
      }
    })
  const { llm } = setup(model)
  expect(await llm.testAndSaveKey('anthropic', 'a-1')).toEqual({ ok: true })
  expect(seen).toBeUndefined()
})
