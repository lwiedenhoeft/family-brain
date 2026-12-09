import { strToU8, unzipSync, zipSync } from 'fflate'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { openDatabase, type OpenResult } from '../db'
import { createSecretStore } from '../secrets'
import { applyPendingRestore, createBackup, InvalidBackupError, isAllowedEntry, KEEP_AUTO, stageRestore, writeAutoBackup } from './index'

let userData: string
let opened: OpenResult

beforeEach(async () => {
  userData = mkdtempSync(join(tmpdir(), 'fb-bk-'))
  opened = await openDatabase({ file: join(userData, 'family-brain.db'), migrationsFolder: join(__dirname, '../../../drizzle'), backupDir: join(userData, 'backups') })
  mkdirSync(join(userData, 'memory', 'wissen'), { recursive: true })
  writeFileSync(join(userData, 'memory', 'wissen', 'arzt.md'), '# Arzt')
  mkdirSync(join(userData, 'uploads'))
  writeFileSync(join(userData, 'uploads', 'brief.pdf'), '%PDF-1')
  const crypto = { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'kwallet', encryptString: (s: string) => Buffer.from(s), decryptString: (b: Buffer) => b.toString() }
  createSecretStore(opened.db, crypto, 'linux').set('llm-key:gemini', 'SECRET-KEY-123')
  return () => opened.sqlite.open && opened.sqlite.close()
})

test('backup contains db, notes, uploads and no secrets', async () => {
  const zip = await createBackup(opened.sqlite, userData, '0.1.0')
  const files = unzipSync(zip)
  expect(Object.keys(files).sort()).toEqual(['backup.json', 'family-brain.db', 'memory/wissen/arzt.md', 'uploads/brief.pdf'])
  expect(Buffer.from(files['family-brain.db']!).includes('SECRET-KEY-123')).toBe(false)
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

test.each(['../../evil', '/etc/passwd', 'C:/x', 'memory\\x.md', 'other.txt', 'memory/../x', 'memory/'])('rejects entry %s', (name) => {
  expect(isAllowedEntry(name)).toBe(false)
})

test('manipulated or incomplete zips change nothing', () => {
  const evil = zipSync({ 'family-brain.db': strToU8('SQLite format 3\0xxxx'), '../../evil': strToU8('x') })
  expect(() => stageRestore(evil, userData)).toThrow(InvalidBackupError)
  expect(() => stageRestore(zipSync({ 'memory/a.md': strToU8('x') }), userData)).toThrow(InvalidBackupError)
  expect(() => stageRestore(zipSync({ 'family-brain.db': strToU8('not sqlite') }), userData)).toThrow(InvalidBackupError)
  expect(() => stageRestore(strToU8('no zip'), userData)).toThrow(InvalidBackupError)
  expect(existsSync(join(userData, 'restore-pending'))).toBe(false)
})

test(`auto backup keeps ${KEEP_AUTO} and fails on missing folder`, () => {
  const folder = mkdtempSync(join(tmpdir(), 'fb-ext-'))
  for (let i = 0; i < 6; i++) writeAutoBackup(folder, new Uint8Array([i]), new Date(2026, 0, 1 + i * 7))
  expect(readdirSync(folder)).toHaveLength(KEEP_AUTO)
  expect(() => writeAutoBackup(join(folder, 'missing'), new Uint8Array())).toThrow(/not reachable/)
})
