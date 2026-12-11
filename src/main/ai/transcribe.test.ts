import { MockLanguageModelV4 } from 'ai/test'
import { APICallError } from 'ai'
import { expect, test } from 'vitest'
import { transcribeAudio, type TranscribeDeps } from './transcribe'

const audio = new Uint8Array([1, 2, 3])
const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 }
}

const deps = (over: Partial<TranscribeDeps>): TranscribeDeps => ({
  provider: () => 'gemini',
  apiKey: () => 'k',
  getModel: () =>
    new MockLanguageModelV4({
      doGenerate: {
        content: [{ type: 'text', text: ' Morgen Turnbeutel waschen ' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage,
        warnings: []
      }
    }),
  ...over
})

test('gemini sends the audio as a file part and trims the text', async () => {
  let parts = ''
  const model = new MockLanguageModelV4({
    doGenerate: async (o) => {
      parts = JSON.stringify(o.prompt)
      return {
        content: [{ type: 'text', text: ' Hallo ' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage,
        warnings: []
      }
    }
  })
  expect(await transcribeAudio(deps({ getModel: () => model }), audio, 'audio/webm')).toEqual({
    ok: true,
    text: 'Hallo'
  })
  expect(parts).toContain('audio/webm')
})

test('openai uses its transcription endpoint', async () => {
  const r = await transcribeAudio(
    deps({ provider: () => 'openai', openaiTranscribe: async (key) => `text with ${key}` }),
    audio,
    'audio/webm'
  )
  expect(r).toEqual({ ok: true, text: 'text with k' })
})

test('anthropic is unsupported, openai without key is no-key', async () => {
  expect(await transcribeAudio(deps({ provider: () => 'anthropic' }), audio, 'audio/webm')).toEqual(
    { ok: false, reason: 'unsupported' }
  )
  expect(
    await transcribeAudio(
      deps({ provider: () => 'openai', apiKey: () => undefined }),
      audio,
      'audio/webm'
    )
  ).toEqual({ ok: false, reason: 'no-key' })
})

test('the ChatGPT plan never transcribes and sends no audio', async () => {
  let sent = false
  const d = deps({
    provider: () => 'chatgpt',
    apiKey: () => 'sk-stray-openai-key',
    openaiTranscribe: async () => ((sent = true), 'x'),
    getModel: () => ((sent = true), new MockLanguageModelV4())
  })
  expect(await transcribeAudio(d, audio, 'audio/webm')).toEqual({ ok: false, reason: 'unsupported' })
  expect(sent).toBe(false)
})

test('provider errors map to categories; empty audio rejected', async () => {
  const failing = new MockLanguageModelV4({
    doGenerate: async () => {
      throw new APICallError({ message: 'x', url: 'u', requestBodyValues: {}, statusCode: 429 })
    }
  })
  expect(await transcribeAudio(deps({ getModel: () => failing }), audio, 'audio/webm')).toEqual({
    ok: false,
    reason: 'quota'
  })
  expect(await transcribeAudio(deps({}), new Uint8Array(), 'audio/webm')).toEqual({
    ok: false,
    reason: 'unknown'
  })
})

test('renderer input is validated before anything reaches a provider', async () => {
  let called = false
  const d = deps({ getModel: () => ((called = true), new MockLanguageModelV4()) })
  expect(await transcribeAudio(d, audio, 'application/pdf')).toEqual({
    ok: false,
    reason: 'unknown'
  })
  expect(await transcribeAudio(d, [1, 2, 3] as unknown as Uint8Array, 'audio/webm')).toEqual({
    ok: false,
    reason: 'unknown'
  })
  expect(
    await transcribeAudio(deps({ provider: () => 'mistral' as never }), audio, 'audio/webm')
  ).toEqual({ ok: false, reason: 'unsupported' })
  expect(called).toBe(false)
})
