import { app } from 'electron'
// Static import: autoUpdater is a lazy getter on CommonJS exports, which a dynamic import's named binding misses.
import { autoUpdater } from 'electron-updater'
import type { UpdateStatus } from '../shared/backup'
import { formatError, log } from './log'

let ready: string | null = null
const SIX_HOURS = 6 * 60 * 60_000

/** Packaged builds only: download in the background, install on quit. Failures are logged, never shown. */
export async function startAutoUpdates(): Promise<void> {
  if (!app.isPackaged) return
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.disableWebInstaller = true
  autoUpdater.logger = { info: (m) => log.info(`updater: ${m}`), warn: (m) => log.warn(`updater: ${m}`), error: (m) => log.warn(`updater: ${m}`), debug: () => undefined }
  autoUpdater.on('update-downloaded', (info) => (ready = info.version))
  // Without a listener an 'error' event (also emitted during install on quit) would throw.
  autoUpdater.on('error', (e) => log.warn(`Update failed: ${formatError(e)}`))
  // checkForUpdates resolves before the download finishes; its own promise must be handled too.
  const check = (): void =>
    void autoUpdater
      .checkForUpdates()
      .then((r) => r?.downloadPromise)
      .catch((e) => log.warn(`Update check failed: ${formatError(e)}`))
  check()
  setInterval(check, SIX_HOURS)
}

export const updateStatus = (): UpdateStatus => ({ version: app.getVersion(), ready })
