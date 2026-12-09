import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { formatError, initLog, log, MAX_LOG_BYTES, tailLog } from './log'

test('formatError includes the cause chain', () => {
  const error = new Error('Database migration failed', { cause: new Error('SQLITE_ERROR: near "THIS"') })
  expect(formatError(error)).toMatch(/Database migration failed[\s\S]*Caused by: Error: SQLITE_ERROR: near "THIS"/)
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
