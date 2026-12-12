import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  nativeTheme,
  safeStorage,
  session,
  shell,
  type Tray
} from 'electron'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import { OAuth2Client } from 'google-auth-library'
import { join } from 'node:path'
import { z } from 'zod'
import { pathToFileURL } from 'node:url'
import icon from '../../resources/icon.png?asset'
import { MigrationError, openDatabase } from './db'
import type { CalendarResult, EventsResult } from '../shared/calendar'
import { createHandle } from './ipc'
import { formatError, initLog, log, tailLog } from './log'
import {
  applyPendingRestore,
  createBackup,
  InvalidBackupError,
  stageRestore,
  writeAutoBackup
} from './backup'
import { startAutoUpdates, updateStatus } from './updates'
import { jobs } from './db/schema'
import type { BackupStatus } from '../shared/backup'
import { createLlm } from './ai'
import { createChatGptAuth, OPENAI_AUTH_ORIGIN } from './ai/chatgpt-auth'
import { startFakeOpenAi } from './ai/fake-openai'
import { memorySecrets } from './test/memory-secrets'
import { createTestModel } from './ai/test-model'
import { transcribeAudio } from './ai/transcribe'
import { createBriefings } from './briefing'
import { createCalendarSource } from './calendars'
import { createFakeFeedFetcher } from './calendars/fake-feed'
import { createFeedStore } from './calendars/feeds'
import { HIDDEN_ARG, hideOnClose, setAutostart, setupTray, showWindow } from './background'
import { createActionRegistry } from './chat/actions'
import { createChat, readCompass } from './chat'
import { createUploads } from './chat/uploads'
import { createSecretStore, isEncryptionReal } from './secrets'
import { createSettingsStore } from './settings'
import { parseSettingsPatch } from './settings-patch'
import { DEFAULT_SETTINGS } from '../shared/settings'
import { isRampupModule } from '../shared/rampup'
import { findSyncFolder } from './sync-folder'
import { initCrashReports } from './telemetry'
import { createVault } from './vault'
import { createTaskStore } from './tasks'
import { createGoogleAccount } from './google/account'
import {
  CalendarAuthError,
  createFakeCalendar,
  createGoogleCalendar,
  type CalendarApi
} from './google/calendar'
import { loginWithGoogle } from './google/oauth'
import { createNotionAuth, NOTION_MCP_URL } from './notion/auth'
import { connectNotionMcp, createMcpTable } from './notion/mcp-table'
import { createNotionSync } from './notion/sync'
import { createFakeTable, FAKE_NOTION_DATABASE_URL } from './notion/table'
import { mobileLinkUrl } from './notion/links'
import { buildMobilePrompt } from '../shared/mobile'
import { createMobileAccess, type MobileAccess } from './notion/index'
import { hardenWindow, restrictPermissions } from './security'

const rendererFile = join(__dirname, '../renderer/index.html')
const devUrl = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined
const appUrl = devUrl ?? pathToFileURL(rendererFile).href

let mainWindow: BrowserWindow | undefined
// Held for the app's lifetime: an unreferenced Tray is garbage-collected and the icon vanishes.
let tray: Tray | undefined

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
  // Autostart launches with --hidden: run in the tray without popping up a window.
  win.on('ready-to-show', () => !process.argv.includes(HIDDEN_ARG) && win.show())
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

// A second launch must also reveal a window hidden in the tray, not just focus it.
const focusMainWindow = (): void => showWindow(mainWindow)

/** Autostart is a convenience; an unwritable autostart folder must not stop the app. */
function trySetAutostart(enabled: boolean): void {
  try {
    setAutostart(enabled)
  } catch (error) {
    log.warn(`Autostart could not be changed: ${formatError(error)}`)
  }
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
  // A restore chosen last session is swapped in now, while the database is still closed.
  try {
    const restored = applyPendingRestore(userData)
    if (restored) log.info(`Backup restored; previous state saved in ${restored}`)
  } catch (error) {
    // Rolled back and set aside: starting with the previous data beats not starting.
    log.error(`Backup restore failed: ${formatError(error)}`)
  }

  const { db, sqlite, backupPath } = await openDatabase({
    file: join(userData, 'family-brain.db'),
    migrationsFolder,
    backupDir: join(userData, 'backups')
  })
  if (backupPath) log.info(`Database backed up before migration: ${backupPath}`)

  const secrets = createSecretStore(db, safeStorage)
  const settings = createSettingsStore(db)
  // The renderer themes web content; title bar and native dialogs follow nativeTheme.
  nativeTheme.themeSource = settings.getAll().theme
  // E2E tests use a local stand-in for OpenAI's sign-in and API (and an in-memory keyring); packaged builds ignore this.
  const fakeOpenAi =
    !app.isPackaged && process.env['FAMILY_BRAIN_TEST_OPENAI'] === '1'
      ? await startFakeOpenAi()
      : undefined
  if (fakeOpenAi) (globalThis as { __fakeOpenAi?: unknown }).__fakeOpenAi = fakeOpenAi
  const chatgptAuth = createChatGptAuth({
    secrets: fakeOpenAi ? memorySecrets() : secrets,
    authOrigin: fakeOpenAi?.origin
  })
  const llm = createLlm(settings, secrets, undefined, undefined, {
    auth: chatgptAuth,
    baseURL: fakeOpenAi && `${fakeOpenAi.origin}/v1`
  })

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
  handle('settings:get', () => settings.getAll())
  handle('settings:update', (raw) => {
    const patch = parseSettingsPatch(raw)
    const before = settings.getAll().profiles
    const next = settings.update(patch)
    if ('autostart' in patch) trySetAutostart(next.autostart)
    if ('theme' in patch) nativeTheme.themeSource = next.theme
    if (
      mobile?.status().state === 'on' &&
      (before.a !== next.profiles.a || before.b !== next.profiles.b)
    ) {
      // Notion shows names: add the new ones as choices, then the sync rewrites the rows. Errors show up in the status.
      void mobile.repair()
    }
    return next
  })
  handle('llm:testKey', (provider, apiKey) => llm.testAndSaveKey(provider, apiKey))
  handle('llm:hasKey', (provider) => llm.hasKey(provider))
  handle('llm:activate', (provider) => llm.activate(provider))
  handle('chatgpt:signIn', () =>
    llm.chatgptSignIn(async (url) => {
      if (fakeOpenAi) {
        // Plays the browser: the fake consents at once and redirects to our loopback listener.
        const consent = await fetch(url, { redirect: 'manual' })
        await fetch(consent.headers.get('location') ?? '')
        return
      }
      if (new URL(url).origin !== OPENAI_AUTH_ORIGIN) throw new Error(`Unexpected auth URL ${url}`)
      await shell.openExternal(url)
    })
  )
  handle('chatgpt:signOut', () => llm.chatgptSignOut())
  handle('chatgpt:status', () => llm.chatgptStatus())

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
  // Assigned right below; the task store reports changes so mobile access can sync them.
  let mobile: MobileAccess | undefined
  const tasks = createTaskStore(db, undefined, () => mobile?.localChanged())

  // E2E tests use an in-memory calendar and skip the browser login; packaged builds ignore this.
  const useTestCalendar = !app.isPackaged && process.env['FAMILY_BRAIN_TEST_CALENDAR'] === '1'
  const clientId = import.meta.env.MAIN_VITE_GOOGLE_CLIENT_ID
  const clientSecret = import.meta.env.MAIN_VITE_GOOGLE_CLIENT_SECRET
  const oauthClient = (): OAuth2Client => new OAuth2Client({ clientId, clientSecret })
  const fakeCalendar = useTestCalendar ? createFakeCalendar() : undefined
  // The fake account keeps its token in memory: CI machines have no keyring, and it holds no real secret.
  const memory = new Map<string, string>()
  const testSecrets: typeof secrets = {
    set: (k, v) => (memory.set(k, v), { ok: true }),
    get: (k) => memory.get(k),
    has: (k) => memory.has(k),
    delete: (k) => void memory.delete(k)
  }
  const google = createGoogleAccount({
    configured: useTestCalendar || Boolean(clientId && clientSecret),
    secrets: useTestCalendar ? testSecrets : secrets,
    connect: (refreshToken) => {
      if (fakeCalendar) return fakeCalendar
      const auth = oauthClient()
      auth.setCredentials({ refresh_token: refreshToken })
      return createGoogleCalendar(auth, () => google.markReauth())
    },
    revoke: async (token) => {
      if (!fakeCalendar) await oauthClient().revokeToken(token)
    }
  })
  const withCalendar = async <T>(
    fn: (api: CalendarApi) => Promise<T>
  ): Promise<CalendarResult<T>> => {
    const api = google.api()
    if (!api) return { ok: false, reason: 'disconnected' }
    try {
      return { ok: true, value: await fn(api) }
    } catch (error) {
      if (error instanceof CalendarAuthError) {
        google.markReauth()
        return { ok: false, reason: 'reauth' }
      }
      log.warn(`Calendar request failed: ${formatError(error)}`)
      return { ok: false, reason: 'unavailable' }
    }
  }

  // E2E tests serve .ics feeds from memory; packaged builds ignore this.
  const useTestFeeds = !app.isPackaged && process.env['FAMILY_BRAIN_TEST_FEEDS'] === '1'
  const feeds = createFeedStore({
    db,
    secrets: useTestFeeds ? testSecrets : secrets,
    fetch: useTestFeeds ? createFakeFeedFetcher() : undefined
  })
  const calendarSource = createCalendarSource({
    google: (from, to) =>
      withCalendar((api) =>
        api.listEvents(settings.getAll().calendars.visible, from.toISOString(), to.toISOString())
      ),
    feeds
  })

  const actions = createActionRegistry(vault, {
    tasks,
    onApplied: (tag) => {
      const n = Number(tag.match(/^rampup:(\d+)$/)?.[1])
      if (isRampupModule(n))
        settings.update({
          rampupDone: [...new Set([...settings.getAll().rampupDone, n])].sort((a, b) => a - b)
        })
    },
    createEvent: async (draft) => {
      const api = google.api()
      const target = settings.getAll().calendars.writeTo
      if (!api || !target) throw new Error('Calendar is not connected')
      return api.createEvent(target, draft)
    }
  })
  // E2E tests use an in-memory Notion table and a fake login; packaged builds ignore this.
  const useTestNotion = !app.isPackaged && process.env['FAMILY_BRAIN_TEST_NOTION'] === '1'
  const fakeNotion = useTestNotion ? createFakeTable() : undefined
  // E2E tests play the phone by editing this table from the Playwright side.
  if (fakeNotion) (globalThis as { __fakeNotion?: unknown }).__fakeNotion = fakeNotion
  let openedLinks: string[] | undefined
  if (fakeNotion)
    Object.defineProperty(globalThis, '__openedLinks', { get: () => openedLinks ?? [] })
  const notionAuth = createNotionAuth({
    secrets: useTestNotion ? testSecrets : secrets,
    canStore: () => isEncryptionReal(safeStorage)
  })
  const names = (): { a: string; b: string } => settings.getAll().profiles
  const notionMcp = connectNotionMcp(NOTION_MCP_URL, notionAuth.sessionProvider(), app.getVersion())
  const notionTable =
    fakeNotion?.table ??
    createMcpTable({
      call: notionMcp.call,
      names,
      dataSource: {
        get: () => settings.getAll().notionDataSource,
        set: (id) => void settings.update({ notionDataSource: id })
      },
      databaseUrl: {
        get: () => settings.getAll().notionDatabaseUrl,
        set: (url) => void settings.update({ notionDatabaseUrl: url })
      }
    })
  const notionSync = createNotionSync({ db, tasks, table: notionTable, names })
  const lastNotionSync = {
    get: (): string | null =>
      db.select().from(jobs).where(eq(jobs.name, 'notion-sync')).get()?.lastRun ?? null,
    set: (iso: string | null): void =>
      void (iso
        ? db
            .insert(jobs)
            .values({ name: 'notion-sync', lastRun: iso })
            .onConflictDoUpdate({ target: jobs.name, set: { lastRun: iso } })
            .run()
        : db.delete(jobs).where(eq(jobs.name, 'notion-sync')).run())
  }
  mobile = createMobileAccess({
    auth: useTestNotion
      ? {
          login: async () => {
            // E2E can hold the fake browser login open by setting this promise.
            await (globalThis as { __notionLoginGate?: Promise<void> }).__notionLoginGate
            return testSecrets.set('notion:oauth', '{}')
          },
          logout: async () => testSecrets.delete('notion:oauth'),
          connected: () => testSecrets.has('notion:oauth')
        }
      : notionAuth,
    table: () => notionTable,
    sync: notionSync,
    lastSync: lastNotionSync,
    reset: async () => {
      // A new Notion database starts with an empty checklist; the app choice and a closed hint stay.
      const guide = settings.getAll().mobileGuide
      settings.update({
        notionDataSource: null,
        notionDatabaseUrl: null,
        mobileGuide: { ...guide, tested: false, partnerShared: false }
      })
      await notionMcp.close()
    },
    log: (m) => log.warn(m)
  })
  const mobileAccess = mobile
  handle('mobile:status', () => mobileAccess.status())
  handle('mobile:setup', async () => {
    const r = await mobileAccess.setup(async (url) => {
      if (new URL(url).origin !== 'https://mcp.notion.com')
        throw new Error(`Unexpected auth URL ${url}`)
      await shell.openExternal(url)
    })
    // The fake table has no Notion answer to learn the address from.
    if (r.ok && fakeNotion) settings.update({ notionDatabaseUrl: FAKE_NOTION_DATABASE_URL })
    return r
  })
  handle('mobile:copyPrompt', () => clipboard.writeText(buildMobilePrompt(settings.getAll().profiles)))
  handle('mobile:openLink', async (key) => {
    const url = mobileLinkUrl(key, settings.getAll().notionDatabaseUrl)
    if (!url) return false
    // E2E runs record the address instead of starting a browser.
    if (fakeNotion) (openedLinks ??= []).push(url)
    else await shell.openExternal(url)
    return true
  })
  handle('mobile:syncNow', async () => (await mobileAccess.syncNow(), mobileAccess.status()))
  handle('mobile:repair', async () => (await mobileAccess.repair(), mobileAccess.status()))
  handle('mobile:stop', (removeCopy) => mobileAccess.stop(removeCopy === true))
  handle('mobile:dismissNotices', () => mobileAccess.dismissNotices())
  // Phone changes only reach us by polling; looking at the app is when they matter.
  handle('mobile:syncIfStale', () => mobileAccess.tick(30_000))
  app.on('before-quit', () => {
    mobileAccess.dispose()
    void notionMcp.close()
  })

  const sendChat = createChat({
    getModel: () => (useTestModel ? createTestModel() : llm.getModel('fast')),
    getSettings: () => settings.getAll(),
    vault,
    actions,
    uploads,
    tasks,
    calendar: () => google.api(),
    events: (from, to) => calendarSource.events(from, to),
    externalTaskIds: () => tasks.externalIds()
  })
  handle('chat:send', (history, rampupModule) =>
    sendChat(history, isRampupModule(rampupModule) ? { rampupModule } : {})
  )
  handle('voice:transcribe', (audio, mediaType) =>
    // The fake still requires real bytes, so E2E proves MediaRecorder captured audio.
    useTestModel
      ? Promise.resolve(
          audio.byteLength > 0
            ? { ok: true as const, text: 'Morgen Turnbeutel waschen' }
            : { ok: false as const, reason: 'unknown' as const }
        )
      : transcribeAudio(
          {
            provider: () => settings.getAll().provider,
            apiKey: (p) => llm.apiKey(p),
            getModel: () => llm.getModel('fast')
          },
          audio,
          mediaType
        )
  )
  handle('chat:upload', (name, bytes) => uploads.save(name, bytes))
  handle('actions:confirm', (id, edited) => actions.confirm(id, edited))
  handle('actions:discard', (id) => actions.discard(id))
  handle('actions:confirmAll', (ids) =>
    actions.confirmAll(z.array(z.string().max(100)).max(50).parse(ids))
  )
  handle('tasks:list', (includeDone) => tasks.list(includeDone))
  handle('tasks:create', (draft) => tasks.create(draft))
  handle('tasks:update', (id, draft) => tasks.update(id, draft))
  handle('tasks:complete', (id) => tasks.complete(id))
  handle('tasks:delete', (id) => tasks.delete(id))
  handle('tasks:dueBuckets', () => tasks.dueBuckets())
  handle('calendar:status', () => google.status())
  let loginRunning = false
  handle('calendar:login', async () => {
    if (useTestCalendar) return google.save('test-token', 'familie@example.org')
    if (google.status().state === 'unconfigured' || loginRunning)
      return { ok: false, reason: 'failed' }
    loginRunning = true
    try {
      const r = await loginWithGoogle(oauthClient(), async (url) => {
        if (new URL(url).origin !== 'https://accounts.google.com')
          throw new Error(`Unexpected auth URL ${url}`)
        await shell.openExternal(url)
      })
      if (!r.ok) return r
      return google.save(r.refreshToken, r.email)
    } finally {
      loginRunning = false
    }
  })
  handle('calendar:disconnect', async () => {
    await google.disconnect()
    // Calendar ids belong to the old account; a different login must not inherit them.
    settings.update({ calendars: DEFAULT_SETTINGS.calendars })
  })
  handle('calendar:list', () => withCalendar((api) => api.listCalendars()))
  const weekEvents = (): Promise<EventsResult> => {
    const from = new Date()
    from.setHours(0, 0, 0, 0)
    const to = new Date(from)
    to.setDate(to.getDate() + 7)
    return calendarSource.events(from, to)
  }
  handle('calendar:week', weekEvents)
  // Renderer input is untrusted shape-wise: the URL and credentials end up in requests and safeStorage.
  const feedId = z.number().int().positive()
  const feedText = (max: number): z.ZodString => z.string().max(max)
  handle('feeds:list', () => feeds.list())
  handle('feeds:add', (input) =>
    feeds.add(
      z
        .strictObject({
          name: feedText(200),
          url: feedText(2000),
          auth: z.strictObject({ user: feedText(200), pass: feedText(500) }).optional()
        })
        .parse(input)
    )
  )
  handle('feeds:update', (id, patch) =>
    feeds.update(
      feedId.parse(id),
      z
        .strictObject({ name: feedText(200).optional(), enabled: z.boolean().optional() })
        .parse(patch)
    )
  )
  handle('feeds:remove', (id) => feeds.remove(feedId.parse(id)))
  handle('feeds:refresh', (id) => feeds.refresh(feedId.parse(id)))

  const briefings = createBriefings({
    db,
    getModel: () => (useTestModel ? createTestModel() : llm.getModel('reasoning')),
    getSettings: () => settings.getAll(),
    tasks,
    events: (from, to) => calendarSource.events(from, to),
    compass: () => readCompass(vault)
  })
  handle('briefing:latest', () => briefings.latest())
  handle('briefing:dismiss', (id) => briefings.dismiss(id))
  handle('briefing:runNow', () => briefings.runNow())
  const lastAuto = (): string | null =>
    db.select().from(jobs).where(eq(jobs.name, 'auto-backup')).get()?.lastRun ?? null
  const backupStatus = (): BackupStatus => {
    const folder = settings.getAll().backupFolder
    return {
      folder,
      lastAuto: lastAuto(),
      folderReachable: folder !== null && existsSync(folder) && statSync(folder).isDirectory()
    }
  }
  let backupRunning: Promise<void> | undefined
  const runAutoBackup = async (force: boolean): Promise<void> => {
    const folder = settings.getAll().backupFolder
    const last = lastAuto()
    if (!folder || (!force && last && Date.now() - Date.parse(last) < 7 * 24 * 60 * 60_000)) return
    // An unplugged drive is retried on the next tick; the settings page shows the state.
    if (!existsSync(folder)) return
    writeAutoBackup(folder, await createBackup(sqlite, userData, app.getVersion()))
    const stamp = new Date().toISOString()
    db.insert(jobs)
      .values({ name: 'auto-backup', lastRun: stamp })
      .onConflictDoUpdate({ target: jobs.name, set: { lastRun: stamp } })
      .run()
  }
  // One at a time: a slow USB write must not overlap the next tick and race on the same file name.
  const autoBackup = (force = false): Promise<void> =>
    (backupRunning ??= runAutoBackup(force).finally(() => (backupRunning = undefined)))

  // Native file dialogs; E2E runs replace dialog.showSaveDialog/showOpenDialog from the test.
  handle('backup:create', async () => {
    const stamp = new Date().toISOString().slice(0, 10)
    const r = await dialog.showSaveDialog({
      defaultPath: `family-brain-backup-${stamp}.zip`,
      filters: [{ name: 'Backup', extensions: ['zip'] }]
    })
    if (r.canceled || !r.filePath) return { ok: false, reason: 'cancelled' }
    try {
      writeFileSync(r.filePath, await createBackup(sqlite, userData, app.getVersion()))
    } catch (e) {
      log.warn(`Backup failed: ${formatError(e)}`)
      return { ok: false, reason: 'failed' }
    }
    return { ok: true, path: r.filePath }
  })
  handle('backup:restore', async () => {
    const r = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Backup', extensions: ['zip'] }]
    })
    const file = r.filePaths[0]
    if (r.canceled || !file) return { ok: false, reason: 'cancelled' }
    try {
      stageRestore(readFileSync(file), userData, { backupFolder: settings.getAll().backupFolder })
    } catch (e) {
      log.warn(`Restore rejected: ${formatError(e)}`)
      return { ok: false, reason: e instanceof InvalidBackupError ? 'invalid' : 'failed' }
    }
    mobileAccess.dispose()
    setTimeout(() => {
      // The new instance needs the lock and, on Windows, unlocked DB files to swap them.
      sqlite.close()
      app.releaseSingleInstanceLock()
      app.relaunch({
        // An AppImage runs from a temp mount that is gone after exit.
        execPath: process.env['APPIMAGE'] || process.execPath,
        // A restore is user-initiated; the restarted app must show its window even after a hidden autostart.
        args: process.argv.slice(1).filter((a) => a !== HIDDEN_ARG)
      })
      app.exit(0)
    }, 300)
    return { ok: true }
  })
  handle('backup:chooseFolder', async () => {
    const r = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    if (!r.canceled && r.filePaths[0]) {
      settings.update({ backupFolder: r.filePaths[0] })
      // A new folder gets its first backup now, not up to a week later.
      await backupRunning?.catch(() => undefined)
      await autoBackup(true).catch((e) => log.warn(`Auto backup failed: ${formatError(e)}`))
    }
    return backupStatus()
  })
  handle('backup:status', () => backupStatus())
  handle('support:copyLog', () => clipboard.writeText(tailLog(300)))
  handle('app:updateStatus', () => updateStatus())
  startAutoUpdates().catch((e) => log.warn(`Updater could not start: ${formatError(e)}`))

  // E2E runs must not fire a real briefing on their own.
  if (app.isPackaged || process.env['FAMILY_BRAIN_NO_SCHEDULER'] !== '1') {
    const tick = (): void => {
      void briefings.tick().catch((e) => log.warn(`Briefing failed: ${formatError(e)}`))
      void autoBackup().catch((e) => log.warn(`Auto backup failed: ${formatError(e)}`))
      void mobileAccess.tick()
      void feeds.refreshDue().catch((e) => log.warn(`Feed refresh failed: ${formatError(e)}`))
    }
    tick()
    // At start, not up to five minutes later: the phone may have changed things overnight.
    void mobileAccess.start()
    const timer = setInterval(tick, 60_000)
    app.on('before-quit', () => clearInterval(timer))
  }

  restrictPermissions(session.defaultSession, appUrl, (wc) => wc === mainWindow?.webContents)
  // Assigned before loading: the renderer calls IPC while it initialises, and the sender check needs the id.
  mainWindow = createWindow()
  const win = mainWindow
  tray = setupTray(() => mainWindow, icon)
  app.on('will-quit', () => tray?.destroy())
  hideOnClose(
    win,
    () => !settings.getAll().trayHintShown,
    () => settings.update({ trayHintShown: true })
  )
  trySetAutostart(settings.getAll().autostart)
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
