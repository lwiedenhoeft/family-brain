import type Database from 'better-sqlite3'
import BetterSqlite from 'better-sqlite3'
import { strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'

export const DB_FILE = 'family-brain.db'
const DATA_DIRS = ['memory', 'uploads'] as const
const PENDING = 'restore-pending'
const SQLITE_HEADER = 'SQLite format 3\0'
// Generous for a family's notes and uploads, small enough that inflating cannot exhaust memory.
export const MAX_ENTRIES = 20_000
export const MAX_UNPACKED_BYTES = 1024 * 1024 * 1024
const REQUIRED_TABLES = ['settings', 'tasks', 'secrets']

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
export async function createBackup(
  sqlite: Database.Database,
  userData: string,
  appVersion: string
): Promise<Uint8Array> {
  const tmp = mkdtempSync(join(tmpdir(), 'fb-backup-'))
  try {
    const dbCopy = join(tmp, DB_FILE)
    await sqlite.backup(dbCopy)
    const copy = new BetterSqlite(dbCopy)
    try {
      stripMachineState(copy)
      copy.pragma('journal_mode = DELETE')
      copy.exec('VACUUM')
    } finally {
      // An open handle keeps the temp dir locked on Windows.
      copy.close()
    }
    const zip: Zippable = {
      [DB_FILE]: readFileSync(dbCopy),
      'backup.json': strToU8(
        JSON.stringify({
          app: 'family-brain',
          version: appVersion,
          createdAt: new Date().toISOString()
        })
      )
    }
    for (const dir of DATA_DIRS) addDir(zip, userData, dir)
    return zipSync(zip, { level: 6 })
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/**
 * Removes what belongs to one machine: secrets (they decrypt only on its keyring) and mobile access
 * (its Notion login is not in the copy, so a restore starts with it off; tasks keep their "came from Notion" mark).
 */
function stripMachineState(db: Database.Database): void {
  const has = (table: string): boolean =>
    db.prepare(`select 1 from sqlite_master where type = 'table' and name = ?`).get(table) !==
    undefined
  db.prepare('delete from secrets').run()
  db.prepare(
    `delete from settings where key in ('notionDataSource', 'notionDatabaseUrl', 'backupFolder')`
  ).run()
  // Backups from before mobile access lack these tables; the migration on next start adds them.
  if (has('notion_links')) db.prepare('delete from notion_links').run()
  if (has('jobs')) db.prepare(`delete from jobs where name = 'notion-sync'`).run()
}

/** Zip-slip guard: only known top-level entries, no absolute paths, no `..`, no backslashes. */
export function isAllowedEntry(name: string): boolean {
  if (name.includes('\\') || name.startsWith('/') || /^[a-zA-Z]:/.test(name)) return false
  const parts = name.split('/')
  if (parts.some((p) => p === '..' || p === '.')) return false
  if (name === DB_FILE || name === 'backup.json') return true
  return (
    DATA_DIRS.includes(parts[0] as (typeof DATA_DIRS)[number]) &&
    parts.length > 1 &&
    parts.at(-1) !== ''
  )
}

/** A backup must be a healthy Family Brain database, or every later start would fail on it. */
function assertUsableDb(file: string): void {
  let db: Database.Database | undefined
  try {
    db = new BetterSqlite(file, { readonly: true, fileMustExist: true })
    if (db.pragma('quick_check', { simple: true }) !== 'ok')
      throw new InvalidBackupError('Database is damaged')
    const tables = new Set(
      (
        db.prepare("select name from sqlite_master where type = 'table'").all() as {
          name: string
        }[]
      ).map((t) => t.name)
    )
    const missing = REQUIRED_TABLES.find((t) => !tables.has(t))
    if (missing) throw new InvalidBackupError(`Database lacks table ${missing}`)
    // Our schema has no triggers or views and one FTS5 table; anything else could undo the cleanup below.
    const foreign = db
      .prepare(
        `select type, name from sqlite_master
         where type in ('trigger', 'view')
            or (type = 'table' and sql like 'create virtual table%' collate nocase and name <> 'notes_fts')`
      )
      .all() as { type: string; name: string }[]
    if (foreign.length > 0)
      throw new InvalidBackupError(
        `Unexpected ${foreign.map((f) => `${f.type} ${f.name}`).join(', ')}`
      )
  } catch (error) {
    throw error instanceof InvalidBackupError
      ? error
      : new InvalidBackupError('Database cannot be opened', { cause: error })
  } finally {
    db?.close()
  }
}

/**
 * Validates and unpacks into restore-pending; the swap happens on the next start, when the DB is closed.
 * Unpacks into a sibling folder first, so restore-pending only ever holds a complete, checked backup.
 */
export function stageRestore(
  zipBytes: Uint8Array,
  userData: string,
  keep: { backupFolder: string | null } = { backupFolder: null }
): void {
  let entries = 0
  let unpacked = 0
  let files: Record<string, Uint8Array>
  try {
    // Limits are checked from the zip directory before anything is inflated.
    files = unzipSync(zipBytes, {
      filter: (f) => {
        if (f.name.endsWith('/')) return false
        if (!isAllowedEntry(f.name)) throw new InvalidBackupError(`Unexpected entry ${f.name}`)
        unpacked += f.originalSize
        if (++entries > MAX_ENTRIES || unpacked > MAX_UNPACKED_BYTES)
          throw new InvalidBackupError('Backup is too large')
        return true
      }
    })
  } catch (error) {
    throw error instanceof InvalidBackupError ? error : new InvalidBackupError('Not a zip file')
  }
  const db = files[DB_FILE]
  if (!db || Buffer.from(db.subarray(0, 16)).toString('latin1') !== SQLITE_HEADER)
    throw new InvalidBackupError('Missing database')

  const staging = join(userData, `restore-staging-${randomBytes(6).toString('hex')}`)
  try {
    for (const [name, bytes] of Object.entries(files)) {
      const target = join(staging, ...name.split('/'))
      if (relative(staging, target).split(sep).includes('..'))
        throw new InvalidBackupError(`Unexpected entry ${name}`)
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, bytes)
    }
    assertUsableDb(join(staging, DB_FILE))
    // The file may be hand-made: strip again, and keep this machine's backup folder instead of the file's.
    const staged = new BetterSqlite(join(staging, DB_FILE))
    try {
      // Schema SQL from the file must not run functions while we modify it.
      staged.pragma('trusted_schema = OFF')
      stripMachineState(staged)
      if (keep.backupFolder)
        staged
          .prepare(`insert into settings (key, value) values ('backupFolder', ?)`)
          .run(JSON.stringify(keep.backupFolder))
      // As in createBackup: one self-contained file, and deleted rows purged from free pages.
      staged.pragma('journal_mode = DELETE')
      staged.exec('VACUUM')
    } finally {
      staged.close()
    }
    const pending = join(userData, PENDING)
    rmSync(pending, { recursive: true, force: true })
    renameSync(staging, pending)
  } catch (error) {
    rmSync(staging, { recursive: true, force: true })
    throw error
  }
}

const sleep = (ms: number): void =>
  void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/** Windows briefly locks files held by Explorer, antivirus or the process that just exited. */
function renameWithRetry(from: string, to: string): void {
  for (let attempt = 0; ; attempt++) {
    try {
      return renameSync(from, to)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (attempt >= 5 || (code !== 'EBUSY' && code !== 'EPERM' && code !== 'EACCES')) throw error
      sleep(200 * (attempt + 1))
    }
  }
}

export class RestoreFailedError extends Error {}

/**
 * Called at startup before the DB opens. Returns the folder holding the previous state, if a restore happened.
 * On failure every move is undone and the pending backup is set aside, so the next start is not stuck on it.
 */
export function applyPendingRestore(userData: string, now = new Date()): string | undefined {
  const pending = join(userData, PENDING)
  if (!existsSync(join(pending, DB_FILE))) return undefined
  const stamp = now.toISOString().replace(/[:.]/g, '-')
  const saved = join(userData, 'backups', `pre-restore-${stamp}`)
  const moved: [string, string][] = []
  const move = (from: string, to: string): void => {
    renameWithRetry(from, to)
    moved.push([from, to])
  }
  try {
    mkdirSync(saved, { recursive: true })
    for (const name of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`, ...DATA_DIRS]) {
      if (existsSync(join(userData, name))) move(join(userData, name), join(saved, name))
    }
    for (const name of [DB_FILE, ...DATA_DIRS]) {
      if (existsSync(join(pending, name))) move(join(pending, name), join(userData, name))
    }
  } catch (error) {
    for (const [from, to] of moved.reverse()) renameWithRetry(to, from)
    renameWithRetry(pending, join(userData, `restore-failed-${stamp}`))
    throw new RestoreFailedError('Restoring the backup failed; the previous state is unchanged', {
      cause: error
    })
  }
  rmSync(pending, { recursive: true, force: true })
  return saved
}

/** Distinct from the manual default name, so rotation never deletes a backup the user saved by hand. */
export const AUTO_PREFIX = 'family-brain-auto-'
export const KEEP_AUTO = 4
const AUTO_NAME = /^family-brain-auto-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}\.zip$/

/** Writes a dated backup into `folder` and keeps the newest four. */
export function writeAutoBackup(folder: string, zip: Uint8Array, now = new Date()): string {
  if (!existsSync(folder) || !statSync(folder).isDirectory())
    throw new Error(`Backup folder not reachable: ${folder}`)
  const file = join(
    folder,
    `${AUTO_PREFIX}${now.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.zip`
  )
  // Write-then-rename: a drive unplugged mid-write leaves a .tmp, never a broken zip that pushes out a good one.
  writeFileSync(`${file}.tmp`, zip)
  renameSync(`${file}.tmp`, file)
  const old = readdirSync(folder, { withFileTypes: true })
    .filter((f) => f.isFile() && AUTO_NAME.test(f.name))
    .map((f) => f.name)
    .sort()
    .slice(0, -KEEP_AUTO)
  for (const f of old) rmSync(join(folder, f))
  return file
}
