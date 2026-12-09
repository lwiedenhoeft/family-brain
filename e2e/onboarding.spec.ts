import { expect, test } from '@playwright/test'
import { launch, newProfile, onboardedProfile } from './helpers'
import { PRIVACY_URL } from '../src/shared/settings'

test('first start shows setup; next is blocked until a key works', async () => {
  const app = await launch(newProfile())
  const page = await app.firstWindow()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Willkommen')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('KI-Anbieter')
  await expect(page.getByRole('radio', { name: /Google Gemini/ })).toBeChecked()
  await expect(page.getByText('Empfohlen')).toBeVisible()
  await expect(page.getByRole('link', { name: /Key-Seite von Google Gemini/ })).toHaveAttribute('href', /aistudio\.google\.com/)
  await expect(page.getByRole('button', { name: 'Weiter' })).toBeDisabled()

  await page.getByRole('radio', { name: 'OpenAI' }).click()
  await expect(page.getByRole('link', { name: /Key-Seite von OpenAI/ })).toHaveAttribute('href', /platform\.openai\.com/)
  await expect(page.getByRole('button', { name: 'Weiter' })).toBeDisabled()

  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Willkommen')
  await expect(page.getByRole('list', { name: 'Fortschritt' })).toContainText('3. Google-Kalender')
  await app.close()
})

test('unfinished setup reappears after restart', async () => {
  const profile = newProfile()
  let app = await launch(profile)
  await (await app.firstWindow()).getByRole('button', { name: 'Weiter' }).click()
  await app.close()

  app = await launch(profile)
  await expect((await app.firstWindow()).getByRole('heading', { level: 1 })).toHaveText('Willkommen')
  await app.close()
})

test('model name in settings persists across reload', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByLabel('Modell „gründlich“')).toHaveAttribute('placeholder', 'gemini-pro-latest')
  await page.getByLabel('Modell „gründlich“').fill('gemini-custom')
  await page.getByRole('button', { name: 'Modelle speichern' }).click()
  await expect(page.getByRole('status')).toHaveText('Gespeichert.')

  await page.reload()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByLabel('Modell „gründlich“')).toHaveValue('gemini-custom')
  await expect(page.getByText('Anonyme Fehlerberichte senden')).toBeVisible()
  await expect(page.getByLabel('Anonyme Fehlerberichte senden')).not.toBeChecked()
  await expect(page.getByRole('link', { name: 'Datenschutzerklärung' })).toHaveAttribute('href', PRIVACY_URL)
  await app.close()
})
