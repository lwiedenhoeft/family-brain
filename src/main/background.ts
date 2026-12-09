import { app, Menu, Tray, nativeImage, dialog, type BrowserWindow } from 'electron'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const HIDDEN_ARG = '--hidden'

export function linuxDesktopEntry(execPath: string): string {
  return ['[Desktop Entry]', 'Type=Application', 'Name=Family Brain', `Exec="${execPath}" ${HIDDEN_ARG}`, 'X-GNOME-Autostart-enabled=true', ''].join('\n')
}

/** Electron's login items do nothing on Linux, so a .desktop file in ~/.config/autostart is used there. */
export function setAutostart(enabled: boolean): void {
  if (!app.isPackaged) return
  if (process.platform === 'linux') {
    const dir = join(homedir(), '.config', 'autostart')
    const file = join(dir, 'family-brain.desktop')
    // AppImages run from a temp mount; APPIMAGE points at the real file.
    const exec = process.env['APPIMAGE'] ?? process.execPath
    if (enabled) {
      mkdirSync(dir, { recursive: true })
      writeFileSync(file, linuxDesktopEntry(exec))
    } else rmSync(file, { force: true })
    return
  }
  app.setLoginItemSettings({ openAtLogin: enabled, args: [HIDDEN_ARG] })
}

let quitting = false

/** Closing the window hides it; the app keeps running for scheduled jobs until "Beenden". */
export function setupTray(getWindow: () => BrowserWindow | undefined, iconPath: string): Tray {
  const show = (): void => {
    const win = getWindow()
    if (!win) return
    win.show()
    win.focus()
  }
  const tray = new Tray(nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 }))
  tray.setToolTip('Family Brain')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Family Brain öffnen', click: show },
      { type: 'separator' },
      {
        label: 'Beenden',
        click: () => {
          quitting = true
          app.quit()
        }
      }
    ])
  )
  tray.on('click', show)
  app.on('before-quit', () => (quitting = true))
  return tray
}

export function hideOnClose(win: BrowserWindow, firstTime: () => boolean, markShown: () => void): void {
  win.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    win.hide()
    if (firstTime()) {
      markShown()
      void dialog.showMessageBox({
        type: 'info',
        message: 'Family Brain läuft im Hintergrund weiter',
        detail: 'So kann es Ihnen das Wochenbriefing pünktlich vorbereiten. Über das Symbol in der Taskleiste öffnen Sie es wieder oder beenden es.'
      })
    }
  })
}
