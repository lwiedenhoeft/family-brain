import type { SecretStore } from '../secrets'

/** In-memory secret store for tests; `encryption: false` mimics a machine without a keyring. */
export function memorySecrets(encryption = true): SecretStore & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    set: (k, v) => (encryption ? (map.set(k, v), { ok: true as const }) : { ok: false as const, reason: 'encryption-unavailable' as const }),
    get: (k) => map.get(k),
    has: (k) => map.has(k),
    delete: (k) => void map.delete(k)
  }
}
