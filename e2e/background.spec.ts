import { expect, test } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

test('briefing card: create now and mark read', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Wochenbriefing jetzt erstellen' }).click()
  const card = page.getByRole('region', { name: 'Wochenbriefing' })
  await expect(card).toContainText('Diese Woche: alles im Griff.')
  await card.getByRole('button', { name: 'Gelesen' }).click()
  await expect(card).toHaveCount(0)
  await app.close()
})

test('briefing error shows category and retry', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Wochenbriefing jetzt erstellen' }).click()
  const card = page.getByRole('region', { name: 'Wochenbriefing' })
  await expect(card.getByRole('alert')).toContainText('kein Key gespeichert')
  await expect(card.getByRole('button', { name: 'Jetzt erstellen' })).toBeVisible()
  await app.close()
})

test('closing the window keeps the app running in the background', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('heading', { level: 1 }).waitFor()
  // Hint dialog on first close: answer it without UI.
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = (async () => ({ response: 0, checkboxChecked: false })) as typeof dialog.showMessageBox
  })
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.isVisible()))).toEqual([false])
  await app.close()
})
