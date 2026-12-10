import type { Settings } from './settings'

export function greeting(
  now: Date,
  settings: Pick<Settings, 'activeProfile' | 'profiles'>
): string {
  const h = now.getHours()
  const time = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'
  return settings.activeProfile === 'shared'
    ? `${time}, ihr beiden`
    : `${time}, ${settings.profiles[settings.activeProfile]}`
}
