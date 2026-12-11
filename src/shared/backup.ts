export interface BackupStatus {
  folder: string | null
  lastAuto: string | null
  folderReachable: boolean
}

export type BackupAction =
  { ok: true; path?: string } | { ok: false; reason: 'cancelled' | 'invalid' | 'failed' }

export interface UpdateStatus {
  version: string
  /** Version downloaded and installed on quit, if any. */
  ready: string | null
}
