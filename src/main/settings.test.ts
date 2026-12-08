import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { DEFAULT_SETTINGS } from '../shared/settings'
import { openDatabase } from './db'
import { createSettingsStore } from './settings'

const migrationsFolder = join(__dirname, '../../drizzle')

async function open(dir: string) {
  return openDatabase({ file: join(dir, 'db.sqlite'), migrationsFolder, backupDir: join(dir, 'backups') })
}

test('defaults when nothing stored', async () => {
  const { db, sqlite } = await open(mkdtempSync(join(tmpdir(), 'fb-settings-')))
  expect(createSettingsStore(db).getAll()).toEqual(DEFAULT_SETTINGS)
  sqlite.close()
})

test('updates persist across connections', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-settings-'))
  const first = await open(dir)
  const models = { ...DEFAULT_SETTINGS.models, openai: { fast: '', reasoning: 'gpt-x' } }
  createSettingsStore(first.db).update({ provider: 'openai', crashReports: true, models })
  first.sqlite.close()

  const second = await open(dir)
  const s = createSettingsStore(second.db).getAll()
  expect(s.provider).toBe('openai')
  expect(s.crashReports).toBe(true)
  expect(s.models.openai.reasoning).toBe('gpt-x')
  expect(s.onboardingDone).toBe(false)
  second.sqlite.close()
})
