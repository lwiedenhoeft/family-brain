import { expect, test, type Page } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

/** Connects the fake Google account (calendar proposals need one), then asks for a parent letter's proposals. */
async function letter(page: Page): Promise<void> {
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: 'Mit Google anmelden' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Verbunden mit' })).toBeVisible()
  await nav.getByRole('button', { name: 'Chat' }).click()
  await page.getByLabel('Nachricht').fill('Elternbrief auswerten')
  await page.getByRole('button', { name: 'Senden' }).click()
  await expect(page.getByRole('region', { name: 'Vorschlag' })).toHaveCount(3)
}

test('several proposals can be confirmed together; the bar warns about the outbound one', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true, testCalendar: true })
  const page = await app.firstWindow()
  await letter(page)
  const bar = page.getByRole('region', { name: 'Alle Vorschläge' })
  await expect(bar).toContainText('2 Aufgaben, 1 Termin')
  await expect(bar).toContainText('Wirkt nach außen')
  await bar.getByRole('button', { name: 'Alle 3 bestätigen' }).click()
  await expect(page.getByRole('region', { name: 'Vorschlag' }).getByRole('status')).toHaveText([
    'Übernommen',
    'Übernommen',
    'Übernommen'
  ])
  await expect(bar).toBeHidden()
  await page.getByRole('navigation').getByRole('button', { name: 'Aufgaben' }).click()
  await expect(page.getByText('5 € mitgeben')).toBeVisible()
  await expect(page.getByText('Regenjacke einpacken')).toBeVisible()
  await app.close()
})

test('a card discarded first stays discarded; the bar then confirms the rest', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true, testCalendar: true })
  const page = await app.firstWindow()
  await letter(page)
  const cards = page.getByRole('region', { name: 'Vorschlag' })
  await cards.nth(1).getByRole('button', { name: 'Verwerfen' }).click()
  await page.getByRole('button', { name: 'Alle 2 bestätigen' }).click()
  await expect(cards.getByRole('status')).toHaveText(['Übernommen', 'Verworfen', 'Übernommen'])
  await app.close()
})

test('the bar waits while a card is being edited, and "Alle verwerfen" discards the open ones', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true, testCalendar: true })
  const page = await app.firstWindow()
  await letter(page)
  const bar = page.getByRole('region', { name: 'Alle Vorschläge' })
  await page
    .getByRole('region', { name: 'Vorschlag' })
    .first()
    .getByRole('button', { name: 'Bearbeiten' })
    .click()
  await expect(bar.getByRole('button', { name: 'Alle 3 bestätigen' })).toBeDisabled()
  await bar.getByRole('button', { name: 'Alle verwerfen' }).click()
  await expect(page.getByRole('region', { name: 'Vorschlag' }).getByRole('status')).toHaveText([
    'Verworfen',
    'Verworfen',
    'Verworfen'
  ])
  // The card that was open for editing shows its proposal again, not a stale text field.
  await expect(page.getByLabel('Vorschlag bearbeiten')).toHaveCount(0)
  await app.close()
})
