import { describe, expect, test, vi } from 'vitest'

vi.mock('electron', () => ({ shell: { openExternal: vi.fn() }, dialog: { showMessageBox: vi.fn() } }))

const { isAllowedExternalUrl, isAppUrl, isTrustedSender } = await import('./security')

const prodApp = 'file:///opt/family-brain/resources/app.asar/out/renderer/index.html'
const devApp = 'http://localhost:5173'

describe('isAllowedExternalUrl', () => {
  test.each([
    ['https://example.org/x', true],
    ['http://example.org', false],
    ['file:///etc/passwd', false],
    ['javascript:alert(1)', false],
    ['not a url', false]
  ])('%s → %s', (url, expected) => {
    expect(isAllowedExternalUrl(url)).toBe(expected)
  })
})

describe('isAppUrl', () => {
  test('prod: same file with hash is app', () => {
    expect(isAppUrl(`${prodApp}#chat`, prodApp)).toBe(true)
  })
  test('prod: same path on another file host is foreign', () => {
    expect(isAppUrl(prodApp.replace('file:///', 'file://attacker.example/'), prodApp)).toBe(false)
  })
  test('prod: other local file is foreign', () => {
    expect(isAppUrl('file:///home/user/evil.html', prodApp)).toBe(false)
  })
  test('dev: same origin is app', () => {
    expect(isAppUrl('http://localhost:5173/src/x', devApp)).toBe(true)
  })
  test('dev: other port is foreign', () => {
    expect(isAppUrl('http://localhost:5174/', devApp)).toBe(false)
  })
  test('https site is foreign', () => {
    expect(isAppUrl('https://example.org', prodApp)).toBe(false)
  })
})

describe('isTrustedSender', () => {
  const main = { webContentsId: 1, isMainFrame: true, frameUrl: prodApp }

  test('main frame of main window is trusted', () => {
    expect(isTrustedSender(main, 1, prodApp)).toBe(true)
  })
  test('other window is rejected', () => {
    expect(isTrustedSender({ ...main, webContentsId: 2 }, 1, prodApp)).toBe(false)
  })
  test('subframe is rejected', () => {
    expect(isTrustedSender({ ...main, isMainFrame: false }, 1, prodApp)).toBe(false)
  })
  test('foreign origin is rejected', () => {
    expect(isTrustedSender({ ...main, frameUrl: 'https://evil.example' }, 1, prodApp)).toBe(false)
  })
  test('no main window yet is rejected', () => {
    expect(isTrustedSender(main, undefined, prodApp)).toBe(false)
  })
})
