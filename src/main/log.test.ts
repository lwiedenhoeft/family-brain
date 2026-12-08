import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { formatError, initLog, log } from './log'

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
