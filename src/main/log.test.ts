import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { formatError, initLog, log, MAX_LOG_BYTES, tailLog } from './log'

test('formatError includes the cause chain', () => {
  const error = new Error('Database migration failed', {
    cause: new Error('SQLITE_ERROR: near "THIS"')
  })
  expect(formatError(error)).toMatch(
    /Database migration failed[\s\S]*Caused by: Error: SQLITE_ERROR: near "THIS"/
  )
})

test('logging survives an unwritable log file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-log-'))
  initLog(dir)
  rmSync(dir, { recursive: true })
  expect(() => log.error('still fine')).not.toThrow()
})

test('large log rotates at start; tail returns the last lines', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-log-'))
  writeFileSync(join(dir, 'main.log'), 'x'.repeat(MAX_LOG_BYTES + 10))
  initLog(dir)
  expect(statSync(join(dir, 'main.1.log')).size).toBeGreaterThan(MAX_LOG_BYTES)
  expect(existsSync(join(dir, 'main.log'))).toBe(false)
  for (let i = 0; i < 400; i++) log.info(`line ${i}`)
  const tail = tailLog(300).trim().split('\n')
  expect(tail).toHaveLength(300)
  expect(tail.at(-1)).toContain('line 399')
})

test('every log line hides key- and token-looking values, whatever logged them', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-log-'))
  initLog(dir)
  const secrets = [
    'AIzaSyA1234567890abcdefghijklmnopqrstuv',
    'sk-proj-abcdefghijklmnopqrstuvwx',
    'sk-ant-api03-abcdefghijklmnopqrstuvwx',
    'ya29.a0AfH6SMBabcdefghijklmnop',
    '1//0gabcdefghijklmnopqrstuvwxyz',
    'ntn_1234567890abcdefghijklmnop',
    'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl'
  ]
  // Google, Notion and updater errors reach the log through formatError, not through the LLM error path.
  log.warn(`Calendar request failed: GaxiosError: invalid_grant ${secrets.join(' ')}`)
  log.warn('request https://x/y?key=SECRET-Q&alt=sse with Authorization: Bearer SECRET-B')
  log.warn('{"access_token":"SECRET-A","refresh_token":"SECRET-R","token_type":"Bearer"}')
  const text = tailLog()
  for (const s of [...secrets, 'SECRET-Q', 'SECRET-B', 'SECRET-A', 'SECRET-R'])
    expect(text).not.toContain(s)
  expect(text).toContain('Calendar request failed: GaxiosError: invalid_grant')
  expect(text).toContain('"token_type":"Bearer"')
})

test('escaped JSON and form-encoded OAuth bodies are redacted too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-log-'))
  initLog(dir)
  // An error message that quotes a JSON body: the quotes arrive backslash-escaped.
  log.warn(
    `Error: ${JSON.stringify(JSON.stringify({ access_token: 'SECRET-E1', refresh_token: 'SECRET-E2' }))}`
  )
  log.warn('POST body refresh_token=SECRET-F1&client_secret=SECRET-F2&grant_type=refresh_token')
  log.warn('body: id_token=SECRET-F3 api_key=SECRET-F4')
  log.warn('client GOCSPX-abcdefghijklmnop1234 rejected')
  const text = tailLog()
  for (const s of [
    'SECRET-E1',
    'SECRET-E2',
    'SECRET-F1',
    'SECRET-F2',
    'SECRET-F3',
    'SECRET-F4',
    'GOCSPX-abcdefghijklmnop1234'
  ])
    expect(text).not.toContain(s)
  expect(text).toContain('grant_type=refresh_token')
})
