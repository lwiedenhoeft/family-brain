import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, test } from 'vitest'
import { IPC_CHANNELS } from '../shared/ipc'
import { openDatabase, type OpenResult } from './db'
import { createSecretStore, isEncryptionReal, type Crypto } from './secrets'

// XOR "encryption" is enough to prove the plaintext never reaches the file.
const fakeCrypto = (backend = 'gnome_libsecret', available = true): Crypto => ({
  isEncryptionAvailable: () => available,
  getSelectedStorageBackend: () => backend,
  encryptString: (s) => Buffer.from(Buffer.from(s).map((b) => b ^ 0x5a)),
  decryptString: (b) => Buffer.from(b.map((x) => x ^ 0x5a)).toString()
})

let opened: OpenResult
let file: string

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-secrets-'))
  file = join(dir, 'family-brain.db')
  opened = await openDatabase({
    file,
    migrationsFolder: join(__dirname, '../../drizzle'),
    backupDir: join(dir, 'backups')
  })
  return () => opened.sqlite.close()
})

describe('secret store', () => {
  test('set then get returns the original value', () => {
    const store = createSecretStore(opened.db, fakeCrypto(), 'linux')
    expect(store.set('gemini', 'AIza-secret-123')).toEqual({ ok: true })
    expect(store.get('gemini')).toBe('AIza-secret-123')
    expect(store.has('gemini')).toBe(true)
  })

  test('overwrites an existing secret', () => {
    const store = createSecretStore(opened.db, fakeCrypto(), 'linux')
    store.set('gemini', 'old')
    store.set('gemini', 'new')
    expect(store.get('gemini')).toBe('new')
  })

  test('plaintext never appears in the database file', () => {
    const store = createSecretStore(opened.db, fakeCrypto(), 'linux')
    store.set('gemini', 'PLAINTEXT-MARKER-42')
    opened.sqlite.pragma('wal_checkpoint(TRUNCATE)')
    expect(readFileSync(file).includes('PLAINTEXT-MARKER-42')).toBe(false)
  })

  test('delete removes the secret', () => {
    const store = createSecretStore(opened.db, fakeCrypto(), 'linux')
    store.set('gemini', 'x')
    store.delete('gemini')
    expect(store.has('gemini')).toBe(false)
  })

  test('refuses to store when only basic_text is available', () => {
    const store = createSecretStore(opened.db, fakeCrypto('basic_text'), 'linux')
    expect(store.set('gemini', 'x')).toEqual({ ok: false, reason: 'encryption-unavailable' })
    expect(store.has('gemini')).toBe(false)
  })
})

describe('isEncryptionReal', () => {
  test('unavailable → false', () => expect(isEncryptionReal(fakeCrypto('x', false), 'win32')).toBe(false))
  test('windows → true', () => expect(isEncryptionReal(fakeCrypto(), 'win32')).toBe(true))
  test('linux keyring → true', () => expect(isEncryptionReal(fakeCrypto('kwallet5'), 'linux')).toBe(true))
  test('linux basic_text → false', () => expect(isEncryptionReal(fakeCrypto('basic_text'), 'linux')).toBe(false))
})

test('the renderer cannot read or write raw secrets', () => {
  // Writing e.g. the Notion grant directly would switch on mobile access without consent.
  expect(IPC_CHANNELS.filter((c) => c.startsWith('secrets:'))).toEqual([])
})
