import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

let file: string | undefined

// ponytail: append-only, no rotation; rotation and "copy log" button arrive in M3.
export function initLog(logDir: string): string {
  mkdirSync(logDir, { recursive: true })
  file = join(logDir, 'main.log')
  return file
}

function write(level: string, message: string): void {
  const line = `${new Date().toISOString()} ${level} ${message}\n`
  if (level === 'ERROR') process.stderr.write(line)
  else process.stdout.write(line)
  // Best effort: a full disk must not stop the startup error dialog from showing.
  try {
    if (file) appendFileSync(file, line)
  } catch (error) {
    process.stderr.write(`log file write failed: ${String(error)}\n`)
  }
}

/** Stack plus the whole `cause` chain, which `Error.stack` leaves out. */
export function formatError(error: unknown): string {
  const parts: string[] = []
  for (let e: unknown = error; e !== undefined && parts.length < 10; e = (e as { cause?: unknown }).cause) {
    parts.push(e instanceof Error ? (e.stack ?? e.message) : String(e))
    if (!(e instanceof Error)) break
  }
  return parts.join('\nCaused by: ')
}

export const log = {
  info: (message: string) => write('INFO', message),
  warn: (message: string) => write('WARN', message),
  error: (message: string) => write('ERROR', message)
}
