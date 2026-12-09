import type Database from 'better-sqlite3'
import BetterSqlite from 'better-sqlite3'
import { strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'

export const DB_FILE = 'family-brain.db'
const DATA_DIRS = ['memory', 'uploads'] as const
const PENDING = 'restore-pending'
const SQLITE_HEADER = 'SQLite format 3\0'

export class InvalidBackupError extends Error {}

function addDir(zip: Zippable, root: string, dir: string): void {
  const full = join(root, dir)
  if (!existsSync(full)) return
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`
    if (entry.isDirectory()) addDir(zip, root, rel)
    else if (entry.isFile()) zip[rel] = readFileSync(join(root, rel))
  }
}

/** Builds the backup zip. Secrets are cleared in the copy: they only decrypt on this machine's keyring. */
export async function createBackup(sqlite: Database.Database, userData: string, appVersion: string): Promise<Uint8Array> {
  const tmp = mkdtempSync(join(tmpdir(), 'fb-backup-'))
  try {
    const dbCopy = join(tmp, DB_FILE)
    await sqlite.backup(dbCopy)
    const copy = new BetterSqlite(dbCopy)
    copy.prepare('delete from secrets').run()
    copy.pragma('journal_mode = DELETE')
    copy.exec('VACUUM')
    copy.close()
    const zip: Zippable = {
      [DB_FILE]: readFileSync(dbCopy),
      'backup.json': strToU8(JSON.stringify({ app: 'family-brain', version: appVersion, createdAt: new Date().toISOString() }))
    }
    for (const dir of DATA_DIRS) addDir(zip, userData, dir)
    return zipSync(zip, { level: 6 })
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/** Zip-slip guard: only known top-level entries, no absolute paths, no `..`, no backslashes. */
export function isAllowedEntry(name: string): boolean {
  if (name.includes('\\') || name.startsWith('/') || /^[a-zA-Z]:/.test(name)) return false
  const parts = name.split('/')
  if (parts.some((p) => p === '..' || p === '.')) return false
  if (name === DB_FILE || name === 'backup.json') return true
  return DATA_DIRS.includes(parts[0] as (typeof DATA_DIRS)[number]) && parts.length > 1 && parts.at(-1) !== ''
}

/** Validates and unpacks into restore-pending; the swap happens on the next start, when the DB is closed. */
export function stageRestore(zipBytes: Uint8Array, userData: string): void {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(zipBytes)
  } catch {
    throw new InvalidBackupError('Not a zip file')
  }
  const names = Object.keys(files).filter((n) => !n.endsWith('/'))
  const bad = names.find((n) => !isAllowedEntry(n))
  if (bad) throw new InvalidBackupError(`Unexpected entry ${bad}`)
  const db = files[DB_FILE]
  if (!db || Buffer.from(db.subarray(0, 16)).toString('latin1') !== SQLITE_HEADER) throw new InvalidBackupError('Missing database')

  const pending = join(userData, PENDING)
  rmSync(pending, { recursive: true, force: true })
  for (const name of names) {
    const target = join(pending, ...name.split('/'))
    if (relative(pending, target).split(sep).includes('..')) throw new InvalidBackupError(`Unexpected entry ${name}`)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, files[name]!)
  }
}

/** Called at startup before the DB opens. Returns the folder holding the previous state, if a restore happened. */
export function applyPendingRestore(userData: string, now = new Date()): string | undefined {
  const pending = join(userData, PENDING)
  if (!existsSync(join(pending, DB_FILE))) return undefined
  const saved = join(userData, 'backups', `pre-restore-${now.toISOString().replace(/[:.]/g, '-')}`)
  mkdirSync(saved, { recursive: true })
  for (const name of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`, ...DATA_DIRS]) {
    if (existsSync(join(userData, name))) renameSync(join(userData, name), join(saved, name))
  }
  for (const name of [DB_FILE, ...DATA_DIRS]) {
    if (existsSync(join(pending, name))) renameSync(join(pending, name), join(userData, name))
  }
  rmSync(pending, { recursive: true, force: true })
  return saved
}

export const AUTO_PREFIX = 'family-brain-backup-'
export const KEEP_AUTO = 4

/** Writes a dated backup into `folder` and keeps the newest four. */
export function writeAutoBackup(folder: string, zip: Uint8Array, now = new Date()): string {
  if (!existsSync(folder) || !statSync(folder).isDirectory()) throw new Error(`Backup folder not reachable: ${folder}`)
  const file = join(folder, `${AUTO_PREFIX}${now.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.zip`)
  writeFileSync(file, zip)
  const old = readdirSync(folder)
    .filter((f) => f.startsWith(AUTO_PREFIX) && f.endsWith('.zip'))
    .sort()
    .slice(0, -KEEP_AUTO)
  for (const f of old) rmSync(join(folder, f))
  return file
}
