import { expect, test, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, Menu: {}, Tray: class {}, nativeImage: {}, dialog: {} }))
const { linuxDesktopEntry } = await import('./background')

test('linux autostart entry starts hidden', () => {
  expect(linuxDesktopEntry('/opt/Family Brain/family-brain')).toContain('Exec="/opt/Family Brain/family-brain" --hidden')
})

test('linux autostart entry escapes per the Desktop Entry spec', () => {
  expect(linuxDesktopEntry('/home/a$b/100%/x"y\\z')).toContain('Exec="/home/a\\\\$b/100%%/x\\\\"y\\\\\\\\z" --hidden')
  expect(() => linuxDesktopEntry('/tmp/x\nExec=evil')).toThrow()
})
