import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { FamilyBrainApi } from '../src/shared/ipc'
import { launch, newProfile, onboardedProfile } from './helpers'

let app: ElectronApplication
let page: Page

test.beforeAll(async () => {
  // Isolated profile so the test never touches a real family's data.
  app = await launch(await onboardedProfile())
  page = await app.firstWindow()
})

test.afterAll(async () => {
  await app?.close()
})

test('opens with German title and dashboard', async () => {
  await expect(page).toHaveTitle('Family Brain')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /^(Gute Nacht|Guten Morgen|Hallo|Guten Abend), /
  )
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
})

test('navigation switches sections', async () => {
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await nav.getByRole('button', { name: 'Wissen' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wissen')
  await expect(nav.getByRole('button', { name: 'Wissen' })).toHaveAttribute('aria-current', 'page')
})

test('renderer has no Node access', async () => {
  const globals = await page.evaluate(() => ({
    require: typeof (window as unknown as { require?: unknown }).require,
    process: typeof (window as unknown as { process?: unknown }).process
  }))
  expect(globals).toEqual({ require: 'undefined', process: 'undefined' })
})

test('bridge exposes exactly the contracted functions', async () => {
  const shape = await page.evaluate(() => {
    const api = (window as unknown as { api: FamilyBrainApi }).api
    return {
      top: Object.keys(api).sort(),
      mobile: Object.keys(api.mobile).sort(),
      feeds: Object.keys(api.feeds ?? {}).sort()
    }
  })
  expect(shape).toEqual({
    top: [
      'actions',
      'backup',
      'briefing',
      'calendar',
      'chat',
      'chatgpt',
      'dataFolderWarning',
      'feeds',
      'llm',
      'mobile',
      'settings',
      'support',
      'tasks',
      'vault',
      'version',
      'voice'
    ],
    mobile: [
      'copyPrompt',
      'dismissNotices',
      'openLink',
      'repair',
      'setup',
      'status',
      'stop',
      'syncIfStale',
      'syncNow'
    ],
    feeds: ['add', 'list', 'refresh', 'remove', 'update']
  })
})

test('version is shown via IPC', async () => {
  await expect(page.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible()
})

test('inline scripts are blocked by CSP', async () => {
  const ran = await page.evaluate(() => {
    const s = document.createElement('script')
    s.textContent = 'window.__injected = true'
    document.body.appendChild(s)
    return (window as unknown as { __injected?: boolean }).__injected === true
  })
  expect(ran).toBe(false)
})

test('network from renderer is blocked by CSP', async () => {
  // Assert the CSP violation itself; a failed fetch alone could also be CORS or no network.
  const violation = await page.evaluate(
    () =>
      new Promise<{ directive: string; blocked: string }>((resolve) => {
        document.addEventListener(
          'securitypolicyviolation',
          (e) => resolve({ directive: e.effectiveDirective, blocked: e.blockedURI }),
          {
            once: true
          }
        )
        void fetch('https://example.org/probe').catch(() => undefined)
      })
  )
  expect(violation).toEqual({ directive: 'connect-src', blocked: 'https://example.org/probe' })
})

test('navigation to foreign URLs is blocked', async () => {
  const before = page.url()
  await page.evaluate(() => {
    window.location.href = 'http://example.org'
  })
  await page.waitForTimeout(500)
  expect(page.url()).toBe(before)
})

test('window.open never creates an app window', async () => {
  const opened = await page.evaluate(() => window.open('http://example.org') === null)
  expect(opened).toBe(true)
  expect(app.windows()).toHaveLength(1)
})

test('permission requests are denied', async () => {
  expect(await page.evaluate(() => Notification.requestPermission())).toBe('denied')
})

test('closing during startup quits without an error dialog', async () => {
  const quick = await launch(newProfile())
  const win = await quick.firstWindow()
  await win.close()
  await quick.close()
})

test('external https links need confirmation; cancel opens nothing', async () => {
  await app.evaluate(({ dialog, shell }) => {
    const g = globalThis as unknown as { asked: string[]; opened: string[] }
    g.asked = []
    g.opened = []
    dialog.showMessageBox = (async (_win: unknown, options: { detail?: string }) => {
      g.asked.push(options.detail ?? '')
      return { response: 1, checkboxChecked: false }
    }) as typeof dialog.showMessageBox
    shell.openExternal = (async (url: string) => {
      g.opened.push(url)
    }) as typeof shell.openExternal
  })
  await page.evaluate(() => window.open('https://example.org/leak?data=secret'))
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { asked: string[] }).asked))
    .toEqual(['example.org'])
  expect(await app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened)).toEqual(
    []
  )
})
