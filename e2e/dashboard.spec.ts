import { expect, test } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

test('dashboard input hands the request to the chat', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByLabel('Was steht an?', { exact: true }).fill('Aufgabe: Turnbeutel waschen')
  await page.getByRole('button', { name: 'An Family Brain senden' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chat')
  await expect(page.getByRole('region', { name: 'Vorschlag' })).toContainText('Turnbeutel waschen')
  // Sent exactly once despite StrictMode's double mount.
  await expect(page.getByText('Aufgabe: Turnbeutel waschen', { exact: true })).toHaveCount(1)
  await app.close()
})
