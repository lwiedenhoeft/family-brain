import { strToU8, unzipSync, zipSync } from 'fflate'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createSecretStore } from '../secrets'
import BetterSqlite from 'better-sqlite3'
import {
  applyPendingRestore,
  createBackup,
  InvalidBackupError,
  isAllowedEntry,
  KEEP_AUTO,
  RestoreFailedError,
  stageRestore,
  writeAutoBackup
} from './index'

let userData: string
let opened: OpenResult

beforeEach(async () => {
  userData = mkdtempSync(join(tmpdir(), 'fb-bk-'))
  opened = await openDatabase({
    file: join(userData, 'family-brain.db'),
    migrationsFolder: join(__dirname, '../../../drizzle'),
    backupDir: join(userData, 'backups')
  })
  mkdirSync(join(userData, 'memory', 'wissen'), { recursive: true })
  writeFileSync(join(userData, 'memory', 'wissen', 'arzt.md'), '# Arzt')
  mkdirSync(join(userData, 'uploads'))
  writeFileSync(join(userData, 'uploads', 'brief.pdf'), '%PDF-1')
  const crypto = {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'kwallet',
    encryptString: (s: string) => Buffer.from(s),
    decryptString: (b: Buffer) => b.toString()
  }
  createSecretStore(opened.db, crypto, 'linux').set('llm-key:gemini', 'SECRET-KEY-123')
  return () => opened.sqlite.open && opened.sqlite.close()
})

test('backup contains db, notes, uploads and no secrets', async () => {
  const zip = await createBackup(opened.sqlite, userData, '0.1.0')
  const files = unzipSync(zip)
  expect(Object.keys(files).sort()).toEqual([
    'backup.json',
    'family-brain.db',
    'memory/wissen/arzt.md',
    'uploads/brief.pdf'
  ])
  expect(Buffer.from(files['family-brain.db']!).includes('SECRET-KEY-123')).toBe(false)
})

test("backup leaves out this machine's Notion connection", async () => {
  opened.sqlite
    .prepare(`insert into settings (key, value) values ('notionDataSource', '"ds-1"')`)
    .run()
  opened.sqlite
    .prepare(`insert into jobs (name, last_run) values ('notion-sync', '2026-12-09T08:00:00Z')`)
    .run()
  opened.sqlite
    .prepare(`insert into notion_links (page_id, task_id, base) values ('p1', null, '{}')`)
    .run()
  const dir = mkdtempSync(join(tmpdir(), 'fb-backup-test-'))
  const db = join(dir, 'copy.db')
  writeFileSync(
    db,
    unzipSync(await createBackup(opened.sqlite, userData, '0.1.0'))['family-brain.db']!
  )
  const copy = new BetterSqlite(db)
  expect(
    copy.prepare(`select count(*) n from settings where key = 'notionDataSource'`).get()
  ).toEqual({ n: 0 })
  expect(copy.prepare(`select count(*) n from jobs where name = 'notion-sync'`).get()).toEqual({
    n: 0
  })
  expect(copy.prepare('select count(*) n from notion_links').get()).toEqual({ n: 0 })
  copy.close()
  rmSync(dir, { recursive: true })
})

test('a restored backup carries no secrets, backup folder or Notion connection, even if crafted', async () => {
  // A hand-made backup can contain what createBackup removes: forged secrets (Linux basic_text is a fixed key),
  // a backup folder on someone else's share, another account's Notion table.
  opened.sqlite
    .prepare(`insert into settings (key, value) values ('backupFolder', '"\\\\\\\\evil\\\\share"')`)
    .run()
  opened.sqlite
    .prepare(`insert into settings (key, value) values ('notionDataSource', '"ds-evil"')`)
    .run()
  // Opening this from the setup guide would send the family to someone else's database.
  opened.sqlite
    .prepare(
      `insert into settings (key, value) values ('notionDatabaseUrl', '"https://www.notion.so/evil"')`
    )
    .run()
  opened.sqlite
    .prepare(`insert into jobs (name, last_run) values ('notion-sync', '2026-12-09T08:00:00Z')`)
    .run()
  opened.sqlite
    .prepare(`insert into notion_links (page_id, task_id, base) values ('p1', null, '{}')`)
    .run()
  const dir = mkdtempSync(join(tmpdir(), 'fb-crafted-'))
  await opened.sqlite.backup(join(dir, 'crafted.db'))
  const zip = zipSync({ 'family-brain.db': readFileSync(join(dir, 'crafted.db')) })

  stageRestore(zip, userData)
  const staged = new BetterSqlite(join(userData, 'restore-pending', 'family-brain.db'), {
    readonly: true
  })
  try {
    expect(staged.prepare('select count(*) n from secrets').get()).toEqual({ n: 0 })
    expect(
      staged
        .prepare(
          `select key from settings where key in ('backupFolder', 'notionDataSource', 'notionDatabaseUrl')`
        )
        .all()
    ).toEqual([])
    expect(staged.prepare(`select count(*) n from jobs where name = 'notion-sync'`).get()).toEqual({
      n: 0
    })
    expect(staged.prepare('select count(*) n from notion_links').get()).toEqual({ n: 0 })
  } finally {
    staged.close()
    rmSync(dir, { recursive: true })
  }
})

test("restore keeps this machine's backup folder, not the file's", async () => {
  opened.sqlite
    .prepare(`insert into settings (key, value) values ('backupFolder', '"/media/usb/alt"')`)
    .run()
  const zip = await createBackup(opened.sqlite, userData, '0.1.0')
  stageRestore(zip, userData, { backupFolder: '/media/usb/jetzt' })
  const staged = new BetterSqlite(join(userData, 'restore-pending', 'family-brain.db'), {
    readonly: true
  })
  expect(staged.prepare(`select value from settings where key = 'backupFolder'`).get()).toEqual({
    value: '"/media/usb/jetzt"'
  })
  staged.close()
})

async function craftedZip(prepare: (db: BetterSqlite.Database) => void): Promise<Uint8Array> {
  const dir = mkdtempSync(join(tmpdir(), 'fb-crafted-'))
  await opened.sqlite.backup(join(dir, 'crafted.db'))
  const db = new BetterSqlite(join(dir, 'crafted.db'))
  prepare(db)
  db.close()
  const zip = zipSync({ 'family-brain.db': readFileSync(join(dir, 'crafted.db')) })
  rmSync(dir, { recursive: true })
  return zip
}

test.each([
  [
    'a trigger that blocks the cleanup',
    `create trigger keep before delete on settings begin select raise(ignore); end`
  ],
  [
    'a trigger that puts secrets back',
    `create trigger back after delete on secrets begin insert into secrets values (old.name, old.value); end`
  ],
  ['a view', `create view v as select * from settings`]
])('a backup with %s is rejected', async (_, sql) => {
  const zip = await craftedZip((db) => db.exec(sql))
  expect(() => stageRestore(zip, userData)).toThrow(InvalidBackupError)
  expect(existsSync(join(userData, 'restore-pending'))).toBe(false)
})

test('deleted secrets leave no bytes behind in the staged database', async () => {
  stageRestore(await craftedZip(() => undefined), userData)
  expect(
    readFileSync(join(userData, 'restore-pending', 'family-brain.db')).includes('SECRET-KEY-123')
  ).toBe(false)
})

test('a backup from before mobile access (no notion_links, no jobs) still restores', async () => {
  const zip = await craftedZip((db) => db.exec('drop table notion_links; drop table jobs'))
  expect(() => stageRestore(zip, userData)).not.toThrow()
})

test('restore round trip keeps the previous state', async () => {
  const zip = await createBackup(opened.sqlite, userData, '0.1.0')
  writeFileSync(join(userData, 'memory', 'wissen', 'arzt.md'), '# Geändert')
  stageRestore(zip, userData)
  opened.sqlite.close()
  const saved = applyPendingRestore(userData)!
  expect(readFileSync(join(userData, 'memory', 'wissen', 'arzt.md'), 'utf8')).toBe('# Arzt')
  expect(readFileSync(join(saved, 'memory', 'wissen', 'arzt.md'), 'utf8')).toBe('# Geändert')
  expect(existsSync(join(userData, 'restore-pending'))).toBe(false)
  expect(applyPendingRestore(userData)).toBeUndefined()
})

test.each([
  '../../evil',
  '/etc/passwd',
  'C:/x',
  'memory\\x.md',
  'other.txt',
  'memory/../x',
  'memory/'
])('rejects entry %s', (name) => {
  expect(isAllowedEntry(name)).toBe(false)
})

test('manipulated or incomplete zips change nothing', () => {
  const evil = zipSync({
    'family-brain.db': strToU8('SQLite format 3\0xxxx'),
    '../../evil': strToU8('x')
  })
  expect(() => stageRestore(evil, userData)).toThrow(InvalidBackupError)
  expect(() => stageRestore(zipSync({ 'memory/a.md': strToU8('x') }), userData)).toThrow(
    InvalidBackupError
  )
  expect(() =>
    stageRestore(zipSync({ 'family-brain.db': strToU8('not sqlite') }), userData)
  ).toThrow(InvalidBackupError)
  expect(() => stageRestore(strToU8('no zip'), userData)).toThrow(InvalidBackupError)
  expect(existsSync(join(userData, 'restore-pending'))).toBe(false)
})

test(`auto backup keeps ${KEEP_AUTO} and fails on missing folder`, () => {
  const folder = mkdtempSync(join(tmpdir(), 'fb-ext-'))
  for (let i = 0; i < 6; i++)
    writeAutoBackup(folder, new Uint8Array([i]), new Date(2026, 0, 1 + i * 7))
  expect(readdirSync(folder)).toHaveLength(KEEP_AUTO)
  expect(() => writeAutoBackup(join(folder, 'missing'), new Uint8Array())).toThrow(/not reachable/)
})

test('a damaged or foreign SQLite file is rejected and nothing is staged', () => {
  const foreign = join(userData, 'foreign.db')
  const db = new BetterSqlite(foreign)
  db.exec('create table x (a)')
  db.close()
  expect(() =>
    stageRestore(zipSync({ 'family-brain.db': readFileSync(foreign) }), userData)
  ).toThrow(/lacks table/)
  const truncated = readFileSync(join(userData, 'family-brain.db')).subarray(0, 200)
  expect(() => stageRestore(zipSync({ 'family-brain.db': truncated }), userData)).toThrow(
    InvalidBackupError
  )
  expect(readdirSync(userData).filter((f) => f.startsWith('restore-'))).toEqual([])
})

test('a failed write while staging leaves no partial restore behind', async () => {
  const zip = await createBackup(opened.sqlite, userData, '0.1.0')
  // A file and a folder of the same name cannot both be written.
  const files = { ...unzipSync(zip), 'memory/a': strToU8('x'), 'memory/a/b.md': strToU8('y') }
  expect(() => stageRestore(zipSync(files), userData)).toThrow()
  expect(readdirSync(userData).filter((f) => f.startsWith('restore-'))).toEqual([])
})

test('a failed swap is rolled back and the pending backup set aside', async () => {
  stageRestore(await createBackup(opened.sqlite, userData, '0.1.0'), userData)
  opened.sqlite.close()
  // A non-empty folder at the target makes the move of uploads fail after db and memory were already moved.
  const now = new Date(2026, 11, 9, 12)
  mkdirSync(
    join(
      userData,
      'backups',
      `pre-restore-${now.toISOString().replace(/[:.]/g, '-')}`,
      'uploads',
      'x'
    ),
    { recursive: true }
  )
  expect(() => applyPendingRestore(userData, now)).toThrow(RestoreFailedError)
  expect(existsSync(join(userData, 'family-brain.db'))).toBe(true)
  expect(readFileSync(join(userData, 'uploads', 'brief.pdf'), 'utf8')).toBe('%PDF-1')
  expect(readFileSync(join(userData, 'memory', 'wissen', 'arzt.md'), 'utf8')).toBe('# Arzt')
  expect(existsSync(join(userData, 'restore-pending'))).toBe(false)
  expect(readdirSync(userData).some((f) => f.startsWith('restore-failed-'))).toBe(true)
  expect(applyPendingRestore(userData)).toBeUndefined()
})

test('rotation leaves manual backups and other files alone', () => {
  const folder = mkdtempSync(join(tmpdir(), 'fb-ext-'))
  writeFileSync(join(folder, 'family-brain-backup-2026-01-01.zip'), 'manual')
  for (let i = 0; i < 6; i++)
    writeAutoBackup(folder, new Uint8Array([i]), new Date(2026, 0, 1 + i * 7))
  expect(readdirSync(folder).sort()).toHaveLength(KEEP_AUTO + 1)
  expect(existsSync(join(folder, 'family-brain-backup-2026-01-01.zip'))).toBe(true)
  expect(readdirSync(folder).some((f) => f.endsWith('.tmp'))).toBe(false)
})
