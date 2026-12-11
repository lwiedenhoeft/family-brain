import { expect, test } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

test('create, edit, search, restore and delete a note', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Wissen' }).click()

  await expect(
    page.getByTestId('note-view').getByRole('heading', { name: 'Familienkompass' })
  ).toBeVisible()

  await page.getByLabel('Titel der neuen Notiz').fill('Schuhgrößen')
  await page.getByRole('button', { name: 'Notiz anlegen' }).click()
  await page.getByLabel('Notiztext').fill('# Schuhgrößen\n\n- Lena: 32 Schuhe\n')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByTestId('note-view').getByRole('listitem')).toHaveText('Lena: 32 Schuhe')

  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByLabel('Notiztext').fill('# Schuhgrößen\n\nversehentlich gelöscht\n')
  await page.getByRole('button', { name: 'Speichern' }).click()

  await page.getByLabel('Wissen durchsuchen').fill('versehentlich')
  await expect(
    page.getByRole('list', { name: 'Suchergebnisse' }).getByRole('button')
  ).toContainText('Schuhgrößen')
  await page.getByLabel('Wissen durchsuchen').fill('')

  await page.getByRole('button', { name: 'Vorherige Version wiederherstellen' }).click()
  await expect(page.getByTestId('note-view')).toContainText('Lena: 32 Schuhe')

  await page.getByRole('button', { name: 'Notiz löschen' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('list', { name: 'Notizen' }).getByText('Schuhgrößen')).toHaveCount(0)
  await app.close()
})

test('HTML in a note is not rendered', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Wissen' }).click()
  await page.getByLabel('Titel der neuen Notiz').fill('Test')
  await page.getByRole('button', { name: 'Notiz anlegen' }).click()
  await page
    .getByLabel('Notiztext')
    .fill('# Test\n\n<img src=x onerror="window.__pwned=1"> <b>fett</b>\n')
  await page.getByRole('button', { name: 'Speichern' }).click()

  const view = page.getByTestId('note-view')
  await expect(view).toContainText('<b>fett</b>')
  await expect(view.locator('img, b')).toHaveCount(0)
  expect(
    await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)
  ).toBeUndefined()
  await app.close()
})

test('unsaved draft is protected when switching notes or sections', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Wissen' }).click()
  await page.getByLabel('Titel der neuen Notiz').fill('Entwurf')
  await page.getByRole('button', { name: 'Notiz anlegen' }).click()
  await page.getByLabel('Notiztext').fill('# Entwurf\n\nnoch nicht gespeichert')

  // Asked in the app's own dialog, never a native one.
  page.on('dialog', () => {
    throw new Error('native dialog')
  })
  const dialog = page.getByRole('alertdialog')
  await page.getByRole('list', { name: 'Notizen' }).getByText('Familienkompass').click()
  await expect(dialog).toContainText('Ungespeicherte Änderungen verwerfen?')
  await dialog.getByRole('button', { name: 'Weiter bearbeiten' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Dashboard' }).click()
  await expect(dialog).toContainText('Ungespeicherte Änderungen verwerfen?')
  await dialog.getByRole('button', { name: 'Weiter bearbeiten' }).click()
  await expect(page.getByLabel('Notiztext')).toHaveValue('# Entwurf\n\nnoch nicht gespeichert')

  await page.getByRole('navigation').getByRole('button', { name: 'Dashboard' }).click()
  await dialog.getByRole('button', { name: 'Verwerfen' }).click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Wissen')
  await app.close()
})

test('clicking a search hit opens the note', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Wissen' }).click()
  await page.getByLabel('Titel der neuen Notiz').fill('Arzt')
  await page.getByRole('button', { name: 'Notiz anlegen' }).click()
  await page.getByLabel('Notiztext').fill('# Arzt\n\nKinderärztin Dr. Yilmaz\n')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page
    .getByRole('list', { name: 'Notizen' })
    .getByRole('button', { name: /Familienkompass/ })
    .click()
  await expect(
    page.getByTestId('note-view').getByRole('heading', { name: 'Familienkompass' })
  ).toBeVisible()

  await page.getByLabel('Wissen durchsuchen').fill('kinderärzt')
  await page
    .getByRole('list', { name: 'Suchergebnisse' })
    .getByRole('button', { name: /Arzt/ })
    .click()
  await expect(page.getByTestId('note-view')).toContainText('Kinderärztin Dr. Yilmaz')
  await app.close()
})
