import { expect, test } from 'vitest'
import { isThemeMode } from '../../../shared/settings'
import { applyTheme, watchTheme } from './theme'

const fakeRoot = (): { classList: { toggle: (c: string, on: boolean) => void; has: () => boolean } } => {
  let dark = false
  return {
    classList: {
      toggle: (c, on) => {
        if (c === 'dark') dark = on
      },
      has: () => dark
    }
  }
}

const fakeMedia = (initial: boolean) => {
  const listeners = new Set<() => void>()
  const m = {
    matches: initial,
    addEventListener: (_: 'change', l: () => void) => listeners.add(l),
    removeEventListener: (_: 'change', l: () => void) => listeners.delete(l),
    flip(to: boolean) {
      m.matches = to
      listeners.forEach((l) => l())
    },
    listeners
  }
  return m
}

test.each([
  ['light', true, false],
  ['light', false, false],
  ['dark', false, true],
  ['dark', true, true],
  ['system', true, true],
  ['system', false, false]
] as const)('%s with a dark OS = %s → dark class %s', (mode, osDark, expected) => {
  const root = fakeRoot()
  applyTheme(mode, osDark, root)
  expect(root.classList.has()).toBe(expected)
})

test('"system" follows the OS while the setting is active, and stops after cleanup', () => {
  const root = fakeRoot()
  const media = fakeMedia(false)
  const stop = watchTheme('system', media, root)
  expect(root.classList.has()).toBe(false)
  media.flip(true)
  expect(root.classList.has()).toBe(true)
  stop()
  expect(media.listeners.size).toBe(0)
})

test('an explicit choice ignores OS changes', () => {
  const root = fakeRoot()
  const media = fakeMedia(true)
  watchTheme('light', media, root)
  media.flip(true)
  expect(root.classList.has()).toBe(false)
  expect(media.listeners.size).toBe(0)
})

test('only the three modes are valid', () => {
  for (const ok of ['system', 'light', 'dark']) expect(isThemeMode(ok)).toBe(true)
  for (const bad of ['', 'Dunkel', 'blue', null, 1]) expect(isThemeMode(bad)).toBe(false)
})
