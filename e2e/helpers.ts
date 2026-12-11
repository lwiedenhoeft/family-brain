import { _electron as electron, type ElectronApplication } from '@playwright/test'
import Database from 'better-sqlite3'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const newProfile = (): string => mkdtempSync(join(tmpdir(), 'fb-e2e-'))

export const launch = (
  userData: string,
  opts: {
    testModel?: boolean
    testCalendar?: boolean
    testNotion?: boolean
    testOpenAi?: boolean
    testFeeds?: boolean
  } = {}
): Promise<ElectronApplication> =>
  electron.launch({
    // Fake media device: a synthetic microphone, no permission UI, no real audio hardware needed.
    args: ['.', `--user-data-dir=${userData}`, '--use-fake-device-for-media-stream'],
    env: {
      ...process.env,
      FAMILY_BRAIN_NO_SCHEDULER: '1',
      ...(opts.testModel ? { FAMILY_BRAIN_TEST_MODEL: '1' } : {}),
      ...(opts.testCalendar ? { FAMILY_BRAIN_TEST_CALENDAR: '1' } : {}),
      ...(opts.testNotion ? { FAMILY_BRAIN_TEST_NOTION: '1' } : {}),
      ...(opts.testOpenAi ? { FAMILY_BRAIN_TEST_OPENAI: '1' } : {}),
      ...(opts.testFeeds ? { FAMILY_BRAIN_TEST_FEEDS: '1' } : {})
    }
  })

/** Profile with setup already done, so tests start on the dashboard. First launch runs the migrations. */
export async function onboardedProfile(): Promise<string> {
  const userData = newProfile()
  const app = await launch(userData)
  // Wait until the UI is up: closing mid-startup is covered by its own test in smoke.spec.ts.
  await (await app.firstWindow()).getByRole('heading', { level: 1 }).waitFor()
  await app.close()
  const db = new Database(join(userData, 'family-brain.db'))
  db.prepare(`insert or replace into settings (key, value) values ('onboardingDone', 'true')`).run()
  db.close()
  return userData
}
