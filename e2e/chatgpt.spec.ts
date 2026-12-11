import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launch, newProfile, onboardedProfile } from './helpers'
import type { FakeOpenAi } from '../src/main/ai/fake-openai'

// The fake OpenAI server runs in the main process; tests flip its behavior there.
const setPlanError = (app: ElectronApplication, code: string | undefined): Promise<void> =>
  app.evaluate((_, c) => {
    ;(globalThis as unknown as { __fakeOpenAi: FakeOpenAi }).__fakeOpenAi.behavior.responsesError =
      c
  }, code)

async function signInFromSettings(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('radio', { name: 'ChatGPT-Abo' }).click()
  await page.getByRole('button', { name: 'Mit ChatGPT anmelden' }).click()
  await expect(page.getByTestId('chatgpt-status')).toHaveText(
    /Mit ChatGPT verbunden.*eltern@example\.org/
  )
}

test('setup works with a ChatGPT plan and no key', async () => {
  const app = await launch(newProfile(), { testOpenAi: true })
  try {
    const page = await app.firstWindow()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('radio', { name: 'ChatGPT-Abo' }).click()
    await expect(page.getByText(/ChatGPT Plus oder Pro/).first()).toBeVisible()
    await expect(page.getByText(/Spracheingabe.*ChatGPT-Abo nicht verfügbar/)).toBeVisible()
    await expect(page.getByLabel('API-Key')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Weiter' })).toBeDisabled()

    await page.getByRole('button', { name: 'Mit ChatGPT anmelden' }).click()
    await expect(page.getByTestId('chatgpt-status')).toHaveText(
      /Mit ChatGPT verbunden.*eltern@example\.org/
    )
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('button', { name: 'Später' }).click()
    await page.getByRole('button', { name: 'Später' }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('button', { name: 'Los geht’s' }).click()
    await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible()
  } finally {
    await app.close()
  }
})

test('settings show the account, a usage link and sign-out; the mic is off', async () => {
  const app = await launch(await onboardedProfile(), { testOpenAi: true })
  try {
    const page = await app.firstWindow()
    await signInFromSettings(page)
    await expect(page.getByRole('link', { name: 'Nutzung ansehen' })).toHaveAttribute(
      'href',
      'https://chatgpt.com/settings/usage'
    )

    await page.getByRole('navigation').getByRole('button', { name: 'Dashboard' }).click()
    await expect(
      page.getByRole('button', { name: 'Spracheingabe ist mit dem ChatGPT-Abo nicht verfügbar' })
    ).toBeDisabled()
    await expect(page.getByText('Spracheingabe braucht OpenAI oder Gemini.')).toBeVisible()

    await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
    await page.getByRole('button', { name: 'Abmelden' }).click()
    await expect(page.getByTestId('chatgpt-status')).toHaveText('Nicht verbunden')
  } finally {
    await app.close()
  }
})

test('plan quota and a revoked sign-in show their messages with a way to the settings', async () => {
  const app = await launch(await onboardedProfile(), { testOpenAi: true })
  try {
    const page = await app.firstWindow()
    await signInFromSettings(page)
    await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()

    await setPlanError(app, 'subscription_sharing_usage_limit_exceeded')
    await page.getByLabel('Nachricht').fill('Was steht an?')
    await page.getByRole('button', { name: 'Senden' }).click()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText(
      'Das Kontingent Ihres ChatGPT-Abos ist für den Moment aufgebraucht'
    )
    await expect(alert.getByRole('link', { name: /Nutzung/ })).toHaveAttribute(
      'href',
      'https://chatgpt.com/settings/usage'
    )
    await expect(alert.getByRole('button', { name: 'Zu den Einstellungen' })).toBeVisible()

    await setPlanError(app, 'subscription_sharing_invalid_user')
    await page.getByRole('button', { name: 'Senden' }).click()
    await expect(page.getByRole('alert')).toContainText('Die Verbindung zu ChatGPT wurde getrennt')
    await page.getByRole('alert').getByRole('button', { name: 'Zu den Einstellungen' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen')
  } finally {
    await app.close()
  }
})
