import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { launch, onboardedProfile } from './helpers'

test('dashboard handover leaves the chat draft attachment unsent', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  try {
    const page = await app.firstWindow()
    const nav = page.getByRole('navigation')
    await nav.getByRole('button', { name: 'Chat' }).click()
    await page.getByLabel('Datei anhängen').setInputFiles(join(__dirname, '../resources/icon.png'))
    await expect(page.getByRole('list', { name: 'Anhänge' })).toContainText('icon.png')

    await nav.getByRole('button', { name: 'Dashboard' }).click()
    await page.getByLabel('Was steht an?', { exact: true }).fill('Aufgabe: Turnbeutel waschen')
    await page.getByRole('button', { name: 'An Family Brain senden' }).click()

    await expect(page.getByRole('region', { name: 'Vorschlag' })).toContainText(
      'Turnbeutel waschen'
    )
    await expect(page.getByText('Anhang/Anhänge')).toHaveCount(0)
    await expect(page.getByRole('list', { name: 'Anhänge' })).toContainText('icon.png')
  } finally {
    await app.close()
  }
})

test('failed handover keeps both the chat draft and the dashboard text', async () => {
  // No test model and no key: the send fails before anything leaves the machine.
  const app = await launch(await onboardedProfile())
  try {
    const page = await app.firstWindow()
    const nav = page.getByRole('navigation')
    await nav.getByRole('button', { name: 'Chat' }).click()
    await page.getByLabel('Nachricht').fill('Entwurf im Chat')

    await nav.getByRole('button', { name: 'Dashboard' }).click()
    await page.getByLabel('Was steht an?', { exact: true }).fill('Frage vom Dashboard')
    await page.getByRole('button', { name: 'An Family Brain senden' }).click()

    await expect(page.getByRole('alert')).toContainText('kein Key gespeichert')
    await expect(page.getByLabel('Nachricht')).toHaveValue(/Entwurf im Chat/)
    await expect(page.getByLabel('Nachricht')).toHaveValue(/Frage vom Dashboard/)
  } finally {
    await app.close()
  }
})
