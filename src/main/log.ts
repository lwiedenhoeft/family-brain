import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

let file: string | undefined

export const MAX_LOG_BYTES = 1024 * 1024

/** Rotates once at startup: main.log over 1 MB becomes main.1.log (replacing the older one). */
export function initLog(logDir: string): string {
  mkdirSync(logDir, { recursive: true })
  file = join(logDir, 'main.log')
  // Best effort: a main.1.log locked on Windows must not block startup.
  try {
    if (existsSync(file) && statSync(file).size > MAX_LOG_BYTES)
      renameSync(file, join(logDir, 'main.1.log'))
  } catch (error) {
    process.stderr.write(`log rotation failed: ${String(error)}\n`)
  }
  return file
}

export function tailLog(lines = 300): string {
  if (!file || !existsSync(file)) return ''
  return readFileSync(file, 'utf8')
    .split('\n')
    .slice(-lines - 1)
    .join('\n')
}

// Users mail the log via "Log kopieren"; any error text (Google, Notion, updater, LLM) may echo a credential.
const SECRET_PATTERNS: [RegExp, string][] = [
  // Query strings and form-encoded OAuth bodies, also as the first parameter.
  [
    /((?:^|[?&\s])(?:key|token|access_token|refresh_token|id_token|client_secret|api_key|code)=)[^&\s"']+/gi,
    '$1***'
  ],
  [/(Bearer\s+)[^\s"',]+/gi, '$1***'],
  // JSON bodies, also quoted inside another string (\" instead of ").
  [
    /(\\?"(?:access_token|refresh_token|id_token|api_key|client_secret)\\?"\s*:\s*\\?")[^"\\]*/gi,
    '$1***'
  ],
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '***'],
  [/\bAIza[\w-]{30,}/g, '***'],
  [/\bGOCSPX-[\w-]{10,}/g, '***'],
  [/\bsk-[\w-]{16,}/g, '***'],
  [/\bya29\.[\w.-]{10,}/g, '***'],
  [/\b1\/\/[\w-]{20,}/g, '***'],
  [/\b(?:ntn|secret)_[\w]{20,}/g, '***']
]

export function redactSecrets(text: string): string {
  return SECRET_PATTERNS.reduce(
    (t, [pattern, replacement]) => t.replace(pattern, replacement),
    text
  )
}

function write(level: string, message: string): void {
  const line = `${new Date().toISOString()} ${level} ${redactSecrets(message)}\n`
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
  for (
    let e: unknown = error;
    e !== undefined && parts.length < 10;
    e = (e as { cause?: unknown }).cause
  ) {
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
