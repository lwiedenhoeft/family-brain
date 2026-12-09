import { app } from 'electron'
import type { UpdateStatus } from '../shared/backup'
import { formatError, log } from './log'

let ready: string | null = null
const SIX_HOURS = 6 * 60 * 60_000

/** Packaged builds only: download in the background, install on quit. Failures are logged, never shown. */
export async function startAutoUpdates(): Promise<void> {
  if (!app.isPackaged) return
  const { autoUpdater } = await import('electron-updater')
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.logger = { info: (m) => log.info(`updater: ${m}`), warn: (m) => log.warn(`updater: ${m}`), error: (m) => log.warn(`updater: ${m}`), debug: () => undefined }
  autoUpdater.on('update-downloaded', (info) => (ready = info.version))
  const check = (): void => void autoUpdater.checkForUpdates().catch((e) => log.warn(`Update check failed: ${formatError(e)}`))
  check()
  setInterval(check, SIX_HOURS)
}

export const updateStatus = (): UpdateStatus => ({ version: app.getVersion(), ready })
