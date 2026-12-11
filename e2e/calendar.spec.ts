import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { launch, onboardedProfile } from './helpers'

test('connect, choose calendars, propose event and confirm it', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true, testCalendar: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')

  await expect(page.getByText('Kein Google-Kalender verbunden.')).toBeVisible()
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: 'Mit Google anmelden' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Verbunden mit' })).toHaveText(
    'Verbunden mit familie@example.org'
  )
  await page.getByRole('checkbox', { name: 'Familie', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Familie', exact: true })).toBeChecked()
  // Read-only calendars can be shown but never chosen as write target.
  await expect(page.getByLabel('Feiertage')).toBeVisible()
  await page.getByRole('combobox', { name: 'Neue Termine eintragen in' }).click()
  await expect(page.getByRole('option')).toHaveText(['Mein Kalender', 'Familie'])
  await page.keyboard.press('Escape')

  // Auto-approve is on, yet a calendar entry still needs confirmation.
  await page.getByLabel('Lokale Änderungen ohne Rückfrage übernehmen').click()
  await nav.getByRole('button', { name: 'Chat' }).click()
  await page.getByLabel('Nachricht').fill('Termin: Elternabend')
  await page.getByRole('button', { name: 'Senden' }).click()
  const card = page.getByRole('region', { name: 'Vorschlag' })
  await expect(card).toContainText('Neuer Termin im Google-Kalender')
  await expect(card).toContainText('Wirkt nach außen – Bestätigung nötig')
  await expect(card).not.toContainText('Aus externem Inhalt')

  await nav.getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByText('Keine Termine in den nächsten 7 Tagen.')).toBeVisible()

  await nav.getByRole('button', { name: 'Chat' }).click()
  await card.getByRole('button', { name: 'Bestätigen' }).click()
  await expect(card.getByRole('status')).toHaveText('Übernommen')

  await nav.getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByLabel('Termine der Woche')).toContainText('17:00 Elternabend')

  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: 'Verbindung trennen' }).click()
  await expect(page.getByRole('button', { name: 'Mit Google anmelden' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Nicht verbunden' })).toBeVisible()
  await app.close()
})

test('an event proposed from an upload names both reasons to confirm', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true, testCalendar: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: 'Mit Google anmelden' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Verbunden mit' })).toBeVisible()
  await nav.getByRole('button', { name: 'Chat' }).click()
  await page.getByLabel('Datei anhängen').setInputFiles(join(__dirname, '../resources/icon.png'))
  await page.getByLabel('Nachricht').fill('Termin: Elternabend')
  await page.getByRole('button', { name: 'Senden' }).click()
  const card = page.getByRole('region', { name: 'Vorschlag' })
  await expect(card).toContainText('Wirkt nach außen – Bestätigung nötig')
  await expect(card).toContainText('Aus externem Inhalt – Bestätigung nötig')
  await app.close()
})

// Reaching the step itself needs a stored LLM key, which needs a keyring CI does not have.
test('setup lists the Google-Kalender step', async () => {
  const { newProfile } = await import('./helpers')
  const app = await launch(newProfile(), { testCalendar: true })
  const page = await app.firstWindow()
  await expect(page.getByRole('list', { name: 'Fortschritt' })).toContainText('Google-Kalender')
  await app.close()
})
