import { expect, test, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, Menu: {}, Tray: class {}, nativeImage: {}, dialog: {} }))
const { linuxDesktopEntry } = await import('./background')

test('linux autostart entry starts hidden', () => {
  expect(linuxDesktopEntry('/opt/Family Brain/family-brain')).toContain('Exec="/opt/Family Brain/family-brain" --hidden')
})
