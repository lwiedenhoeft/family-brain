import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import * as schema from './schema'

export type Db = BetterSQLite3Database<typeof schema>

export const KEEP_BACKUPS = 5
const BACKUP_PREFIX = 'pre-migration-'

export class MigrationError extends Error {
  constructor(
    readonly backupPath: string | undefined,
    readonly cause: unknown
  ) {
    super(`Database migration failed${backupPath ? ` (backup: ${backupPath})` : ''}`, { cause })
  }
}

export interface OpenOptions {
  file: string
  migrationsFolder: string
  backupDir: string
}

export interface OpenResult {
  db: Db
  sqlite: Database.Database
  backupPath?: string
}

// Same rule drizzle's migrator applies: a migration is pending if it is newer than the last applied one.
function countPending(sqlite: Database.Database, migrationsFolder: string): number {
  const migrations = readMigrationFiles({ migrationsFolder })
  const hasTable = sqlite
    .prepare(`select 1 from sqlite_master where type = 'table' and name = '__drizzle_migrations'`)
    .get()
  if (!hasTable) return migrations.length
  const last = sqlite
    .prepare('select created_at from __drizzle_migrations order by created_at desc limit 1')
    .get() as { created_at: number } | undefined
  return migrations.filter((m) => !last || Number(last.created_at) < m.folderMillis).length
}

function pruneBackups(backupDir: string): void {
  const backups = readdirSync(backupDir)
    .filter((f) => f.startsWith(BACKUP_PREFIX))
    .sort()
  for (const old of backups.slice(0, -KEEP_BACKUPS)) rmSync(join(backupDir, old))
}

export async function openDatabase({ file, migrationsFolder, backupDir }: OpenOptions): Promise<OpenResult> {
  const existed = existsSync(file)
  const sqlite = new Database(file)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })

  let backupPath: string | undefined
  if (existed && countPending(sqlite, migrationsFolder) > 0) {
    mkdirSync(backupDir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    backupPath = join(backupDir, `${BACKUP_PREFIX}${stamp}.db`)
    // Online backup instead of a file copy: in WAL mode the main file alone can be incomplete.
    await sqlite.backup(backupPath)
    pruneBackups(backupDir)
  }

  try {
    migrate(db, { migrationsFolder })
  } catch (cause) {
    sqlite.close()
    throw new MigrationError(backupPath, cause)
  }
  return { db, sqlite, backupPath }
}
