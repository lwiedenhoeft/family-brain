export type SecretSetResult = { ok: true } | { ok: false; reason: 'encryption-unavailable' }

/** Every channel the renderer may call. Adding one here is the only way to widen the bridge. */
export interface IpcContract {
  'app:version': { args: []; result: string }
  'secrets:set': { args: [name: string, value: string]; result: SecretSetResult }
  'secrets:has': { args: [name: string]; result: boolean }
  'secrets:delete': { args: [name: string]; result: void }
}

export type IpcChannel = keyof IpcContract

export const IPC_CHANNELS = [
  'app:version',
  'secrets:set',
  'secrets:has',
  'secrets:delete'
] as const satisfies readonly IpcChannel[]

export interface FamilyBrainApi {
  version(): Promise<string>
  secrets: {
    set(name: string, value: string): Promise<SecretSetResult>
    has(name: string): Promise<boolean>
    delete(name: string): Promise<void>
  }
}
