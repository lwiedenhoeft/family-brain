import { expect, test } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

test('dictation appends to a dashboard draft without submitting it', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  try {
    const page = await app.firstWindow()
    const draft = page.getByLabel('Was steht an?', { exact: true })
    await draft.fill('Notiz:')
    await page.getByRole('button', { name: 'Spracheingabe' }).click()
    await page.getByRole('button', { name: 'Aufnahme beenden' }).click()
    await expect(draft).toHaveValue('Notiz: Morgen Turnbeutel waschen')
    await draft.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chat')
  } finally {
    await app.close()
  }
})
