import Database from 'better-sqlite3'
import { cpSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, test } from 'vitest'
import { KEEP_BACKUPS, MigrationError, openDatabase } from './index'

const realMigrations = join(__dirname, '../../../drizzle')

let dir: string
let file: string
let backupDir: string
let migrationsFolder: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'fb-db-'))
  file = join(dir, 'family-brain.db')
  backupDir = join(dir, 'backups')
  migrationsFolder = join(dir, 'drizzle')
  cpSync(realMigrations, migrationsFolder, { recursive: true })
})

// Appends a migration to the copied journal, as `drizzle-kit generate` would.
function addMigration(tag: string, sql: string): void {
  const journalPath = join(migrationsFolder, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8'))
  const last = journal.entries[journal.entries.length - 1]
  journal.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1000, tag })
  writeFileSync(journalPath, JSON.stringify(journal))
  writeFileSync(join(migrationsFolder, `${tag}.sql`), sql)
}

const backups = (): string[] => {
  try {
    return readdirSync(backupDir)
  } catch {
    return []
  }
}

describe('openDatabase', () => {
  test('fresh install creates schema without a backup', async () => {
    const { sqlite, backupPath } = await openDatabase({ file, migrationsFolder, backupDir })
    expect(
      sqlite.prepare(`select name from sqlite_master where name = 'secrets'`).get()
    ).toBeTruthy()
    expect(backupPath).toBeUndefined()
    expect(backups()).toEqual([])
    sqlite.close()
  })

  test('up-to-date schema runs no migration and makes no backup', async () => {
    ;(await openDatabase({ file, migrationsFolder, backupDir })).sqlite.close()
    const { sqlite, backupPath } = await openDatabase({ file, migrationsFolder, backupDir })
    expect(backupPath).toBeUndefined()
    expect(backups()).toEqual([])
    sqlite.close()
  })

  test('new migration backs up first and keeps data', async () => {
    const first = await openDatabase({ file, migrationsFolder, backupDir })
    first.sqlite.prepare(`insert into secrets values ('k', x'01')`).run()
    first.sqlite.close()

    addMigration('0001_notes', 'CREATE TABLE `notes` (`id` integer PRIMARY KEY);')
    const { sqlite, backupPath } = await openDatabase({ file, migrationsFolder, backupDir })

    expect(backupPath).toBeDefined()
    expect(sqlite.prepare(`select name from sqlite_master where name = 'notes'`).get()).toBeTruthy()
    expect(sqlite.prepare('select count(*) as n from secrets').get()).toEqual({ n: 1 })
    const backup = new Database(backupPath!, { readonly: true })
    expect(
      backup.prepare(`select name from sqlite_master where name = 'notes'`).get()
    ).toBeUndefined()
    expect(backup.prepare('select count(*) as n from secrets').get()).toEqual({ n: 1 })
    backup.close()
    sqlite.close()
  })

  test(`keeps only the newest ${KEEP_BACKUPS} backups`, async () => {
    ;(await openDatabase({ file, migrationsFolder, backupDir })).sqlite.close()
    for (let i = 1; i <= KEEP_BACKUPS + 1; i++) {
      addMigration(`000${i}_t${i}`, `CREATE TABLE \`t${i}\` (\`id\` integer);`)
      ;(await openDatabase({ file, migrationsFolder, backupDir })).sqlite.close()
    }
    expect(backups()).toHaveLength(KEEP_BACKUPS)
  })

  test('failed migration rolls back and reports the backup path', async () => {
    const first = await openDatabase({ file, migrationsFolder, backupDir })
    first.sqlite.prepare(`insert into secrets values ('k', x'01')`).run()
    first.sqlite.close()

    addMigration(
      '0001_broken',
      'CREATE TABLE `half` (`id` integer);\n--> statement-breakpoint\nTHIS IS NOT SQL;'
    )
    const error = await openDatabase({ file, migrationsFolder, backupDir }).catch((e) => e)

    expect(error).toBeInstanceOf(MigrationError)
    expect(error.backupPath).toMatch(/pre-migration-/)
    const db = new Database(file, { readonly: true })
    expect(db.prepare(`select name from sqlite_master where name = 'half'`).get()).toBeUndefined()
    expect(db.prepare('select count(*) as n from secrets').get()).toEqual({ n: 1 })
    db.close()
  })

  test('calendar-feeds migration adds the feed tables to an existing database and keeps its data', async () => {
    // Start from the schema before calendar feeds, as an installed app would have it.
    const journalPath = join(migrationsFolder, 'meta/_journal.json')
    const full = readFileSync(journalPath, 'utf8')
    const journal = JSON.parse(full)
    journal.entries = journal.entries.filter(
      (e: { tag: string }) => e.tag !== '0006_calendar-feeds'
    )
    writeFileSync(journalPath, JSON.stringify(journal))
    const before = await openDatabase({ file, migrationsFolder, backupDir })
    before.sqlite
      .prepare(
        `insert into tasks (title, assignee, created_at) values ('Müll raus', 'shared', '2026-12-11')`
      )
      .run()
    before.sqlite.close()

    writeFileSync(journalPath, full)
    const { sqlite, backupPath } = await openDatabase({ file, migrationsFolder, backupDir })
    expect(backupPath).toBeDefined()
    expect(sqlite.prepare('select title from tasks').all()).toEqual([{ title: 'Müll raus' }])
    sqlite
      .prepare(
        `insert into calendar_feeds (name, url, created_at) values ('Müll', 'https://x/a.ics', 'now')`
      )
      .run()
    sqlite
      .prepare(
        `insert into calendar_feed_events (feed_id, uid, title, start, end, all_day) values (1, 'u', 'Bio', '2026-12-12', '2026-12-13', 1)`
      )
      .run()
    // Removing a subscription drops its cached events with it.
    sqlite.prepare('delete from calendar_feeds where id = 1').run()
    expect(sqlite.prepare('select count(*) n from calendar_feed_events').get()).toEqual({ n: 0 })
    sqlite.close()
  })
})
