import { DEFAULT_SETTINGS, type Settings } from '../shared/settings'
import type { Db } from './db'
import { settings } from './db/schema'

export function createSettingsStore(db: Db) {
  function getAll(): Settings {
    const stored = Object.fromEntries(
      db.select().from(settings).all().map((row) => [row.key, JSON.parse(row.value)])
    )
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      models: { ...DEFAULT_SETTINGS.models, ...stored.models },
      profiles: { ...DEFAULT_SETTINGS.profiles, ...stored.profiles },
      calendars: { ...DEFAULT_SETTINGS.calendars, ...stored.calendars },
      briefing: { ...DEFAULT_SETTINGS.briefing, ...stored.briefing },
      mobileGuide: { ...DEFAULT_SETTINGS.mobileGuide, ...stored.mobileGuide }
    }
  }

  function update(patch: Partial<Settings>): Settings {
    db.transaction((tx) => {
      for (const [key, value] of Object.entries(patch)) {
        const json = JSON.stringify(value)
        tx.insert(settings).values({ key, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run()
      }
    })
    return getAll()
  }

  return { getAll, update }
}

export type SettingsStore = ReturnType<typeof createSettingsStore>
