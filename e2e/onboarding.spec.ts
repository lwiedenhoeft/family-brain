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
  await expect(page.getByRole('link', { name: /Key-Seite von Google Gemini/ })).toHaveAttribute(
    'href',
    /aistudio\.google\.com/
  )
  await expect(page.getByRole('button', { name: 'Weiter' })).toBeDisabled()

  await page.getByRole('radio', { name: 'OpenAI' }).click()
  await expect(page.getByRole('link', { name: /Key-Seite von OpenAI/ })).toHaveAttribute(
    'href',
    /platform\.openai\.com/
  )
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
  await expect((await app.firstWindow()).getByRole('heading', { level: 1 })).toHaveText(
    'Willkommen'
  )
  await app.close()
})

test('model name in settings persists across reload', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByLabel('Modell „gründlich“')).toHaveAttribute(
    'placeholder',
    'gemini-pro-latest'
  )
  await page.getByLabel('Modell „gründlich“').fill('gemini-custom')
  await page.getByRole('button', { name: 'Modelle speichern' }).click()
  await expect(page.getByRole('status')).toHaveText('Gespeichert.')

  await page.reload()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByLabel('Modell „gründlich“')).toHaveValue('gemini-custom')
  await expect(page.getByText('Anonyme Fehlerberichte senden')).toBeVisible()
  await expect(page.getByLabel('Anonyme Fehlerberichte senden')).not.toBeChecked()
  await expect(page.getByRole('link', { name: 'Datenschutzerklärung' })).toHaveAttribute(
    'href',
    PRIVACY_URL
  )
  await app.close()
})

test('the phone step is optional: skipping keeps mobile access off, going through turns it on', async () => {
  for (const through of [false, true]) {
    const app = await launch(newProfile(), { testOpenAi: true, testNotion: true })
    const page = await app.firstWindow()
    const heading = page.getByRole('heading', { level: 1 })
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('radio', { name: 'ChatGPT-Abo' }).click()
    await page.getByRole('button', { name: 'Mit ChatGPT anmelden' }).click()
    await expect(page.getByTestId('chatgpt-status')).toContainText('Mit ChatGPT verbunden')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.getByRole('list', { name: 'Fortschritt' })).toContainText('4. Auf dem Handy')
    await page.getByRole('button', { name: 'Später' }).click()
    await expect(heading).toHaveText('Auf dem Handy')
    await page.getByRole('button', { name: 'Zurück', exact: true }).click()
    await expect(heading).toHaveText('Google-Kalender')
    await page.getByRole('button', { name: 'Später' }).click()

    if (through) {
      await page.getByLabel('Ich habe das gelesen und bin einverstanden').click()
      await page
        .getByRole('region', { name: 'App wählen' })
        .getByRole('button', { name: 'Weiter' })
        .click()
      await page.getByRole('button', { name: 'Mit Notion verbinden' }).click()
      await expect(page.getByRole('region', { name: 'Handy verbinden' })).toBeVisible()
      // Connected: the step can now be left with "Weiter" instead of "Später".
      await expect(page.getByRole('button', { name: 'Später' })).toHaveCount(0)
      await page.getByRole('button', { name: 'Weiter' }).last().click()
    } else {
      await page.getByRole('button', { name: 'Später' }).click()
    }
    await expect(heading).toHaveText('Fehlerberichte')
    await page.getByRole('button', { name: 'Zurück', exact: true }).click()
    await expect(heading).toHaveText('Auf dem Handy')
    // Back on the phone step after connecting: the database is still known.
    if (through)
      await expect(
        page.getByRole('button', { name: 'Datenbank in Notion zum Teilen öffnen' })
      ).toBeEnabled()
    await page
      .getByRole('button', { name: through ? 'Weiter' : 'Später' })
      .last()
      .click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('button', { name: 'Los geht’s' }).click()

    await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
    if (through)
      await expect(
        page.getByRole('status').filter({ hasText: 'Mobiler Zugriff ist an' })
      ).toBeVisible()
    else await expect(page.getByRole('region', { name: 'App wählen' })).toBeVisible()
    await app.close()
  }
})
