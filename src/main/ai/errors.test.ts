import { APICallError } from 'ai'
import { expect, test, vi } from 'vitest'
import { log } from '../log'
import { ChatGptSignedOutError, ChatGptUnavailableError } from './chatgpt-auth'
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

// ChatGPT plan errors arrive as an in-stream error event; the SDK reports them with status 400 and the code in `data`.
const planError = (code: string, param: string | null = null, statusCode = 400): APICallError =>
  new APICallError({ message: code, url: 'https://api.openai.com/v1/responses', requestBodyValues: {}, statusCode, data: { type: 'error', error: { type: 'invalid_request_error', code, message: code, param } } })

test.each([
  ['subscription_sharing_usage_limit_exceeded', null, 'plan-quota'],
  ['subscription_sharing_user_not_eligible', null, 'not-eligible'],
  ['subscription_sharing_invalid_user', null, 'signed-out'],
  ['subscription_sharing_usage_unavailable', null, 'unavailable'],
  ['subscription_sharing_user_unavailable', null, 'unavailable'],
  ['subscription_sharing_unsupported_capability', 'model', 'plan-model'],
  ['subscription_sharing_unsupported_capability', 'tools', 'unknown'],
  ['subscription_sharing_route_not_supported', null, 'unknown'],
  ['chatpass_v2_scope_not_authorized', null, 'unknown']
])('ChatGPT plan code %s (param %s) → %s, by code not status', (code, param, expected) => {
  expect(classifyLlmError(planError(code, param), 'chatgpt')).toBe(expected)
})

test('a plan code in the response body is found too', () => {
  const body = JSON.stringify({ error: { code: 'subscription_sharing_usage_limit_exceeded' } })
  expect(classifyLlmError(apiError(429, body), 'chatgpt')).toBe('plan-quota')
})

test.each([
  [401, 'signed-out'],
  [403, 'not-eligible'],
  [429, 'plan-quota'],
  [503, 'unavailable']
])('ChatGPT pre-stream {"detail"} answer with status %s → %s', (status, expected) => {
  expect(classifyLlmError(apiError(status, '{"detail":"…"}'), 'chatgpt')).toBe(expected)
})

test('sign-in errors from the token store map to their kinds', () => {
  expect(classifyLlmError(new ChatGptSignedOutError('x'), 'chatgpt')).toBe('signed-out')
  expect(classifyLlmError(new ChatGptUnavailableError('x'), 'chatgpt')).toBe('unavailable')
})

test('key providers keep their status mapping', () => {
  expect(classifyLlmError(apiError(401), 'openai')).toBe('invalid-key')
  expect(classifyLlmError(apiError(429), 'gemini')).toBe('quota')
})
