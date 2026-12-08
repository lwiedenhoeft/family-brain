import { eq } from 'drizzle-orm'
import type { SecretSetResult } from '../shared/ipc'
import type { Db } from './db'
import { secrets } from './db/schema'

/** The subset of Electron's `safeStorage` we use; injected so tests need no Electron runtime. */
export interface Crypto {
  isEncryptionAvailable(): boolean
  getSelectedStorageBackend?(): string
  encryptString(plain: string): Buffer
  decryptString(encrypted: Buffer): string
}

// On Linux without a keyring, Electron reports encryption as available but uses
// `basic_text`, a hardcoded password — effectively plaintext.
export function isEncryptionReal(crypto: Crypto, platform = process.platform): boolean {
  if (!crypto.isEncryptionAvailable()) return false
  if (platform !== 'linux') return true
  return crypto.getSelectedStorageBackend?.() !== 'basic_text'
}

export function createSecretStore(db: Db, crypto: Crypto, platform = process.platform) {
  return {
    set(name: string, value: string): SecretSetResult {
      if (!isEncryptionReal(crypto, platform)) return { ok: false, reason: 'encryption-unavailable' }
      const encrypted = crypto.encryptString(value)
      db.insert(secrets)
        .values({ name, value: encrypted })
        .onConflictDoUpdate({ target: secrets.name, set: { value: encrypted } })
        .run()
      return { ok: true }
    },
    get(name: string): string | undefined {
      const row = db.select().from(secrets).where(eq(secrets.name, name)).get()
      return row ? crypto.decryptString(row.value) : undefined
    },
    has(name: string): boolean {
      return db.select({ name: secrets.name }).from(secrets).where(eq(secrets.name, name)).get() !== undefined
    },
    delete(name: string): void {
      db.delete(secrets).where(eq(secrets.name, name)).run()
    }
  }
}

export type SecretStore = ReturnType<typeof createSecretStore>
