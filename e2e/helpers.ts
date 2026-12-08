import { _electron as electron, type ElectronApplication } from '@playwright/test'
import Database from 'better-sqlite3'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const newProfile = (): string => mkdtempSync(join(tmpdir(), 'fb-e2e-'))

export const launch = (userData: string): Promise<ElectronApplication> =>
  electron.launch({ args: ['.', `--user-data-dir=${userData}`] })

/** Profile with setup already done, so tests start on the dashboard. First launch runs the migrations. */
export async function onboardedProfile(): Promise<string> {
  const userData = newProfile()
  const app = await launch(userData)
  await app.firstWindow()
  await app.close()
  const db = new Database(join(userData, 'family-brain.db'))
  db.prepare(`insert or replace into settings (key, value) values ('onboardingDone', 'true')`).run()
  db.close()
  return userData
}
