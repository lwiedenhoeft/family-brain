import { dialog, shell, type BrowserWindow, type Session, type WebContents } from 'electron'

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

/**
 * External https links open only after the user confirms in a native dialog, so a programmatic
 * navigation or window.open can never silently carry data out to the browser.
 */
async function confirmAndOpenExternal(win: BrowserWindow, url: string): Promise<void> {
  if (!isAllowedExternalUrl(url) || win.isDestroyed()) return
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    buttons: ['Im Browser öffnen', 'Abbrechen'],
    defaultId: 0,
    cancelId: 1,
    message: 'Diese Seite im Browser öffnen?',
    detail: new URL(url).host
  })
  if (response === 0) await shell.openExternal(url)
}

export function hardenWindow(win: BrowserWindow, appUrl: string): void {
  // A plain https link without target=_blank lands here too.
  win.webContents.on('will-navigate', (event, url) => {
    if (isAppUrl(url, appUrl)) return
    event.preventDefault()
    void confirmAndOpenExternal(win, url)
  })
  win.webContents.on('will-redirect', (event, url) => {
    if (!isAppUrl(url, appUrl)) event.preventDefault()
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    void confirmAndOpenExternal(win, url)
    return { action: 'deny' }
  })
}

/** Only the microphone, audio only, for our own UI (voice input). Everything else is denied. */
export function isAllowedPermission(permission: string, origin: string, mediaTypes: readonly string[] | undefined, appUrl: string): boolean {
  if (permission !== 'media' || !isAppUrl(origin, appUrl)) return false
  return mediaTypes !== undefined && mediaTypes.length > 0 && mediaTypes.every((t) => t === 'audio')
}

/** `isMainWindow` limits grants to our own window's top frame; a subframe's URL never borrows the window's. */
export function restrictPermissions(session: Session, appUrl: string, isMainWindow: (wc: WebContents) => boolean): void {
  session.setPermissionRequestHandler((wc, permission, callback, details) => {
    const media = 'mediaTypes' in details ? details.mediaTypes : undefined
    callback(details.isMainFrame && isMainWindow(wc) && isAllowedPermission(permission, details.requestingUrl, media, appUrl))
  })
  // Checks carry no media type and, under file://, an opaque origin; judge by the window's own URL instead.
  session.setPermissionCheckHandler(
    (wc, permission, _origin, details) =>
      !!wc && details.isMainFrame !== false && isMainWindow(wc) && isAllowedPermission(permission, wc.getURL(), [details.mediaType ?? 'unknown'], appUrl)
  )
}
