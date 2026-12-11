import { useEffect } from 'react'
import type { ThemeMode } from '../../../shared/settings'

interface Root {
  classList: { toggle(token: string, force: boolean): unknown }
}
interface Media {
  matches: boolean
  addEventListener(type: 'change', listener: () => void): void
  removeEventListener(type: 'change', listener: () => void): void
}

export function applyTheme(mode: ThemeMode, osDark: boolean, root: Root): void {
  root.classList.toggle('dark', mode === 'dark' || (mode === 'system' && osDark))
}

/** Applies `mode` now; with "system" it keeps following the OS until the returned cleanup runs. */
export function watchTheme(mode: ThemeMode, media: Media, root: Root): () => void {
  const update = (): void => applyTheme(mode, media.matches, root)
  update()
  if (mode !== 'system') return () => undefined
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}

const darkQuery = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)')

/** Before settings load: follow the OS, so the default "system" never flashes the wrong theme. */
export const applySystemTheme = (): void =>
  applyTheme('system', darkQuery().matches, document.documentElement)

export function useTheme(mode: ThemeMode | undefined): void {
  useEffect(
    () => (mode ? watchTheme(mode, darkQuery(), document.documentElement) : undefined),
    [mode]
  )
}
