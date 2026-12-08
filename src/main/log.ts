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
  if (file) appendFileSync(file, line)
}

export const log = {
  info: (message: string) => write('INFO', message),
  warn: (message: string) => write('WARN', message),
  error: (message: string) => write('ERROR', message)
}
