import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { app, BrowserWindow, dialog, safeStorage, session } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import icon from '../../resources/icon.png?asset'
import { MigrationError, openDatabase } from './db'
import { createHandle } from './ipc'
import { formatError, initLog, log } from './log'
import { createLlm } from './ai'
import { createTestModel } from './ai/test-model'
import { createActionRegistry } from './chat/actions'
import { createChat } from './chat'
import { createUploads } from './chat/uploads'
import { createSecretStore } from './secrets'
import { createSettingsStore } from './settings'
import { findSyncFolder } from './sync-folder'
import { initCrashReports } from './telemetry'
import { createVault } from './vault'
import { createTaskStore } from './tasks'
import { denyAllPermissions, hardenWindow } from './security'

const rendererFile = join(__dirname, '../renderer/index.html')
const devUrl = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined
const appUrl = devUrl ?? pathToFileURL(rendererFile).href

let mainWindow: BrowserWindow | undefined

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Family Brain',
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true
    }
  })
  hardenWindow(win, appUrl)
  win.on('ready-to-show', () => win.show())
  return win
}

// Awaited so a missing renderer or dead dev server reaches the startup error dialog.
// Closing the window mid-load also rejects; that is a normal quit, not a startup error.
async function loadRenderer(win: BrowserWindow): Promise<void> {
  let closing = false
  const markClosing = (): void => {
    closing = true
  }
  win.once('close', markClosing)
  win.webContents.once('destroyed', markClosing)
  app.once('before-quit', markClosing)
  try {
    if (devUrl) await win.loadURL(devUrl)
    else await win.loadFile(rendererFile)
  } catch (error) {
    // A window torn down mid-load rejects (ERR_FAILED) before any close event fires;
    // give the teardown a moment so a normal quit is not reported as a startup error.
    await new Promise((resolve) => setTimeout(resolve, 300))
    if (!closing && !win.isDestroyed()) throw error
  } finally {
    app.removeListener('before-quit', markClosing)
  }
}

function focusMainWindow(): void {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
}

function showStartupError(error: unknown): void {
  const backupHint =
    error instanceof MigrationError && error.backupPath
      ? `\n\nIhre Daten wurden vorher gesichert:\n${error.backupPath}`
      : ''
  log.error(`Startup failed: ${formatError(error)}`)
  dialog.showErrorBox(
    'Family Brain konnte nicht starten',
    `Beim Start ist ein Fehler aufgetreten. Details stehen in der Log-Datei:\n${join(app.getPath('userData'), 'logs', 'main.log')}${backupHint}`
  )
}

async function start(): Promise<void> {
  const userData = app.getPath('userData')
  initLog(join(userData, 'logs'))
  log.info(`Family Brain ${app.getVersion()} starting`)

  // Packaged builds ship migrations as extraResources; dev reads them from the repo.
  const migrationsFolder = app.isPackaged
    ? join(process.resourcesPath, 'drizzle')
    : join(app.getAppPath(), 'drizzle')
  const { db, sqlite, backupPath } = await openDatabase({
    file: join(userData, 'family-brain.db'),
    migrationsFolder,
    backupDir: join(userData, 'backups')
  })
  if (backupPath) log.info(`Database backed up before migration: ${backupPath}`)

  const secrets = createSecretStore(db, safeStorage)
  const settings = createSettingsStore(db)
  const llm = createLlm(settings, secrets)

  const crashReports = await initCrashReports({
    consent: settings.getAll().crashReports,
    dsn: import.meta.env.MAIN_VITE_SENTRY_DSN,
    release: app.getVersion(),
    getProvider: () => settings.getAll().provider
  })
  log.info(`Crash reports ${crashReports ? 'enabled' : 'disabled'}`)

  const handle = createHandle(() => mainWindow?.webContents.id, appUrl)
  handle('app:version', () => app.getVersion())
  handle('app:dataFolderWarning', () => findSyncFolder(userData) ?? null)
  handle('secrets:set', (name, value) => secrets.set(name, value))
  handle('secrets:has', (name) => secrets.has(name))
  handle('secrets:delete', (name) => secrets.delete(name))
  handle('settings:get', () => settings.getAll())
  handle('settings:update', (patch) => settings.update(patch))
  handle('llm:testKey', (provider, apiKey) => llm.testAndSaveKey(provider, apiKey))
  handle('llm:hasKey', (provider) => llm.hasKey(provider))
  handle('llm:activate', (provider) => llm.activate(provider))

  // Everything the renderer writes is a user action; LLM writes go through the chat's approval flow.
  const vault = createVault(join(userData, 'memory'), sqlite)
  handle('vault:list', () => vault.list())
  handle('vault:read', (id) => vault.read(id))
  handle('vault:create', (title) => vault.create(title, 'user'))
  handle('vault:write', (id, content) => vault.write(id, content, 'user'))
  handle('vault:delete', (id) => vault.delete(id, 'user'))
  handle('vault:search', (query) => vault.search(query))
  handle('vault:hasHistory', (id) => vault.hasHistory(id))
  handle('vault:restorePrevious', (id) => vault.restorePrevious(id, 'user'))

  // E2E tests swap in a scripted model; packaged builds ignore the variable.
  const useTestModel = !app.isPackaged && process.env['FAMILY_BRAIN_TEST_MODEL'] === '1'
  const uploads = createUploads(join(userData, 'uploads'))
  const tasks = createTaskStore(db)
  const actions = createActionRegistry(vault, tasks)
  const sendChat = createChat({
    getModel: () => (useTestModel ? createTestModel() : llm.getModel('fast')),
    getSettings: () => settings.getAll(),
    vault,
    actions,
    uploads,
    tasks
  })
  handle('chat:send', (history) => sendChat(history))
  handle('chat:upload', (name, bytes) => uploads.save(name, bytes))
  handle('actions:confirm', (id, edited) => actions.confirm(id, edited))
  handle('actions:discard', (id) => actions.discard(id))
  handle('tasks:list', (includeDone) => tasks.list(includeDone))
  handle('tasks:create', (draft) => tasks.create(draft))
  handle('tasks:update', (id, draft) => tasks.update(id, draft))
  handle('tasks:complete', (id) => tasks.complete(id))
  handle('tasks:delete', (id) => tasks.delete(id))
  handle('tasks:dueBuckets', () => tasks.dueBuckets())

  denyAllPermissions(session.defaultSession)
  // Assigned before loading: the renderer calls IPC while it initialises, and the sender check needs the id.
  mainWindow = createWindow()
  await loadRenderer(mainWindow)
}

// A second process writing the same SQLite file would risk corruption.
if (!app.requestSingleInstanceLock()) {
  app.exit(0)
} else {
  app.on('second-instance', focusMainWindow)

  app.whenReady().then(async () => {
    electronApp.setAppUserModelId('de.familybrain.app')
    app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))
    try {
      await start()
    } catch (error) {
      showStartupError(error)
      app.exit(1)
    }
  })

  app.on('window-all-closed', () => app.quit())
}
