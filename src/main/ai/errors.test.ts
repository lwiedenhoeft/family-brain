import { APICallError } from 'ai'
import { expect, test } from 'vitest'
import { classifyLlmError } from './errors'

const apiError = (statusCode: number | undefined, responseBody = '') =>
  new APICallError({
    message: 'x',
    url: 'https://api',
    requestBodyValues: {},
    statusCode,
    responseBody
  })

test.each([
  [401, '', 'invalid-key'],
  [403, '', 'invalid-key'],
  [400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', 'invalid-key'],
  [429, '', 'quota'],
  [400, '{"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}', 'quota'],
  [503, '', 'unavailable'],
  [404, 'model not found', 'unknown']
])('status %s → %s', (status, body, expected) => {
  expect(classifyLlmError(apiError(status, body))).toBe(expected)
})

test('network failure → unavailable', () => {
  expect(
    classifyLlmError(new TypeError('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND') }))
  ).toBe('unavailable')
})

test('anything else → unknown', () => {
  expect(classifyLlmError(new Error('boom'))).toBe('unknown')
})
