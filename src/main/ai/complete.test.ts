import { MockLanguageModelV4, convertArrayToReadableStream } from 'ai/test'
import { APICallError } from 'ai'
import { expect, test } from 'vitest'
import { completeText } from './complete'

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 }
}

// A model that only streams: the ChatGPT plan route rejects non-streaming requests.
const streamOnly = (chunks: unknown[]): MockLanguageModelV4 =>
  new MockLanguageModelV4({
    doGenerate: async () => {
      throw new Error('doGenerate must not be called')
    },
    doStream: async () => ({ stream: convertArrayToReadableStream(chunks as never[]) })
  })

test('returns the text of a streaming model', async () => {
  const model = streamOnly([
    { type: 'text-start', id: '1' },
    { type: 'text-delta', id: '1', delta: 'Hallo ' },
    { type: 'text-delta', id: '1', delta: 'Welt' },
    { type: 'text-end', id: '1' },
    { type: 'finish', finishReason: { unified: 'stop', raw: 'stop' }, usage }
  ])
  expect(await completeText({ model, prompt: 'p', maxRetries: 0 })).toBe('Hallo Welt')
})

test('rethrows the provider error from the stream, not a generic no-output error', async () => {
  const error = new APICallError({
    message: 'limit',
    url: 'u',
    requestBodyValues: {},
    statusCode: 400,
    data: { error: { code: 'subscription_sharing_usage_limit_exceeded' } }
  })
  const model = streamOnly([{ type: 'error', error }])
  await expect(completeText({ model, prompt: 'p', maxRetries: 0 })).rejects.toBe(error)
})

test('rethrows when the request itself fails', async () => {
  const error = new APICallError({
    message: 'down',
    url: 'u',
    requestBodyValues: {},
    statusCode: 503
  })
  const model = new MockLanguageModelV4({
    doStream: async () => {
      throw error
    }
  })
  await expect(completeText({ model, prompt: 'p', maxRetries: 0 })).rejects.toBe(error)
})
