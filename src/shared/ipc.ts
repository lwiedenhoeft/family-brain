import type { KeyTestResult, Provider, Settings } from './settings'

export type SecretSetResult = { ok: true } | { ok: false; reason: 'encryption-unavailable' }

/** Every channel the renderer may call. Adding one here is the only way to widen the bridge. */
export interface IpcContract {
  'app:version': { args: []; result: string }
  'app:dataFolderWarning': { args: []; result: string | null }
  'secrets:set': { args: [name: string, value: string]; result: SecretSetResult }
  'secrets:has': { args: [name: string]; result: boolean }
  'secrets:delete': { args: [name: string]; result: void }
  'settings:get': { args: []; result: Settings }
  'settings:update': { args: [patch: Partial<Settings>]; result: Settings }
  'llm:testKey': { args: [provider: Provider, apiKey: string]; result: KeyTestResult }
  'llm:hasKey': { args: [provider: Provider]; result: boolean }
  'llm:activate': { args: [provider: Provider]; result: boolean }
}

export type IpcChannel = keyof IpcContract

export const IPC_CHANNELS = [
  'app:version',
  'app:dataFolderWarning',
  'secrets:set',
  'secrets:has',
  'secrets:delete',
  'settings:get',
  'settings:update',
  'llm:testKey',
  'llm:hasKey',
  'llm:activate'
] as const satisfies readonly IpcChannel[]

export interface FamilyBrainApi {
  version(): Promise<string>
  dataFolderWarning(): Promise<string | null>
  secrets: {
    set(name: string, value: string): Promise<SecretSetResult>
    has(name: string): Promise<boolean>
    delete(name: string): Promise<void>
  }
  settings: {
    get(): Promise<Settings>
    update(patch: Partial<Settings>): Promise<Settings>
  }
  llm: {
    testKey(provider: Provider, apiKey: string): Promise<KeyTestResult>
    hasKey(provider: Provider): Promise<boolean>
    activate(provider: Provider): Promise<boolean>
  }
}
