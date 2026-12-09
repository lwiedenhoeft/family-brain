import { expect, test, vi } from 'vitest'
import { createGoogleAccount } from './account'
import { createFakeCalendar } from './calendar'

function memorySecrets(encryption = true) {
  const m = new Map<string, string>()
  return {
    set: (k: string, v: string) => (encryption ? (m.set(k, v), { ok: true as const }) : { ok: false as const, reason: 'encryption-unavailable' as const }),
    get: (k: string) => m.get(k),
    has: (k: string) => m.has(k),
    delete: (k: string) => void m.delete(k)
  }
}

test('connect, status, reauth and disconnect with revoke', async () => {
  const secrets = memorySecrets()
  const revoke = vi.fn(async () => undefined)
  const acc = createGoogleAccount({ configured: true, secrets, connect: () => createFakeCalendar(), revoke })
  expect(acc.status()).toEqual({ state: 'disconnected' })
  acc.save('r1', 'anna@example.org')
  expect(acc.status()).toEqual({ state: 'connected', email: 'anna@example.org' })
  expect(acc.api()).toBeDefined()
  acc.markReauth()
  expect(acc.status()).toEqual({ state: 'reauth', email: 'anna@example.org' })
  await acc.disconnect()
  expect(acc.status()).toEqual({ state: 'disconnected' })
  expect(revoke).toHaveBeenCalledWith('r1')
  expect(secrets.has('google:refresh-token')).toBe(false)
})

test('unconfigured build and missing encryption', () => {
  expect(createGoogleAccount({ configured: false, secrets: memorySecrets(), connect: () => createFakeCalendar(), revoke: async () => undefined }).status()).toEqual({ state: 'unconfigured' })
  const acc = createGoogleAccount({ configured: true, secrets: memorySecrets(false), connect: () => createFakeCalendar(), revoke: async () => undefined })
  expect(acc.save('r', 'e')).toEqual({ ok: false, reason: 'encryption-unavailable' })
})
