import { shell, type BrowserWindow, type Session } from 'electron'

/**
 * True if `url` points into the bundled renderer. For `file:` the origin is
 * always "null", so file URLs are compared by path instead.
 */
export function isAppUrl(url: string, appUrl: string): boolean {
  let candidate: URL
  let app: URL
  try {
    candidate = new URL(url)
    app = new URL(appUrl)
  } catch {
    return false
  }
  if (app.protocol === 'file:') {
    // Host matters too: file://other-host/... is a remote (UNC) file, not our bundle.
    return candidate.protocol === 'file:' && candidate.host === app.host && candidate.pathname === app.pathname
  }
  return candidate.origin === app.origin
}

export function isAllowedExternalUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

export interface SenderInfo {
  webContentsId: number
  isMainFrame: boolean
  frameUrl: string
}

export function isTrustedSender(
  sender: SenderInfo,
  mainWebContentsId: number | undefined,
  appUrl: string
): boolean {
  return (
    sender.webContentsId === mainWebContentsId &&
    sender.isMainFrame &&
    isAppUrl(sender.frameUrl, appUrl)
  )
}

export function hardenWindow(win: BrowserWindow, appUrl: string): void {
  // A plain https link without target=_blank lands here, so it opens in the browser like one with it.
  win.webContents.on('will-navigate', (event, url) => {
    if (isAppUrl(url, appUrl)) return
    event.preventDefault()
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
  })
  win.webContents.on('will-redirect', (event, url) => {
    if (!isAppUrl(url, appUrl)) event.preventDefault()
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
}

// Later changes (e.g. voice input) allow individual permissions explicitly.
export function denyAllPermissions(session: Session): void {
  session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  session.setPermissionCheckHandler(() => false)
}
