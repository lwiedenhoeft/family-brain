import { expect, test } from '@playwright/test'
import Database from 'better-sqlite3'
import { join } from 'node:path'
import { launch, onboardedProfile } from './helpers'

test('module closes only after confirmation and counts as done', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Kennenlernen' }).click()
  await expect(page.getByRole('status')).toHaveText('0 von 5 erledigt')

  await page
    .getByRole('list', { name: 'Module' })
    .getByRole('listitem')
    .nth(2)
    .getByRole('button', { name: 'Starten' })
    .click()
  await page.getByLabel('Nachricht').fill('fertig')
  await page.getByRole('button', { name: 'Senden' }).click()
  const card = page.getByRole('region', { name: 'Vorschlag' })
  await expect(card).toContainText('keine Nüsse')
  await card.getByRole('button', { name: 'Bestätigen' }).click()
  await expect(card.getByRole('status')).toHaveText('Übernommen')

  await page.getByRole('button', { name: 'Zurück zur Übersicht' }).click()
  await expect(page.getByRole('status')).toHaveText('1 von 5 erledigt')
  await page.getByRole('navigation').getByRole('button', { name: 'Wissen' }).click()
  await expect(page.getByTestId('note-view')).toContainText('keine Nüsse')
  await app.close()
})

test('voice input fills the message field', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
  await page.getByRole('button', { name: 'Spracheingabe' }).click()
  await page.getByRole('button', { name: 'Aufnahme beenden' }).click()
  await expect(page.getByLabel('Nachricht')).toHaveValue('Morgen Turnbeutel waschen')
  await app.close()
})

test('microphone is disabled with Anthropic', async () => {
  const profile = await onboardedProfile()
  const db = new Database(join(profile, 'family-brain.db'))
  db.prepare(
    `insert or replace into settings (key, value) values ('provider', '"anthropic"')`
  ).run()
  db.close()
  const app = await launch(profile)
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
  await expect(
    page.getByRole('button', { name: 'Spracheingabe ist mit Anthropic nicht verfügbar' })
  ).toBeDisabled()
  await expect(page.getByText('Spracheingabe braucht OpenAI oder Gemini.')).toBeVisible()
  await page.getByRole('button', { name: 'In den Einstellungen wechseln' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen')
  await app.close()
})
