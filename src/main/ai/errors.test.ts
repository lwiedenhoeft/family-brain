import { APICallError } from 'ai'
import { expect, test, vi } from 'vitest'
import { log } from '../log'
import { classifyLlmError, reportLlmError } from './errors'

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
  [
    400,
    '{"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}',
    'quota'
  ],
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

test('only reportLlmError logs, once, on one line and without key parameters', () => {
  const warn = vi.spyOn(log, 'warn').mockImplementation(() => {})
  const error = apiError(404, '')
  error.message = 'Not found\nat https://api/x?key=SECRET123&alt=sse'
  classifyLlmError(error)
  expect(warn).not.toHaveBeenCalled()
  expect(reportLlmError(error)).toBe('unknown')
  expect(warn).toHaveBeenCalledTimes(1)
  expect(warn.mock.calls[0]![0]).toBe(
    'LLM call failed with 404: Not found at https://api/x?key=***&alt=sse'
  )
  const info = vi.spyOn(log, 'info').mockImplementation(() => {})
  expect(reportLlmError(apiError(429))).toBe('quota')
  expect(warn).toHaveBeenCalledTimes(1)
  expect(info).toHaveBeenCalledWith('LLM call failed: quota')
  warn.mockRestore()
  info.mockRestore()
})

test('bearer and JWT-looking tokens never reach the log', () => {
  const warn = vi.spyOn(log, 'warn').mockImplementation(() => undefined)
  const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1In0.c2lnbmF0dXJl'
  reportLlmError(apiError(418, `echo Authorization: Bearer at-SECRET-1 and ${jwt}`))
  const line = warn.mock.calls[0]![0]
  expect(line).not.toContain('at-SECRET-1')
  expect(line).not.toContain(jwt)
  expect(line).toContain('Bearer ***')
  warn.mockRestore()
})
