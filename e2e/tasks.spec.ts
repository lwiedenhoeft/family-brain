import { expect, test, type Page } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

const day = (offset: number): string => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function addTask(page: Page, title: string, due: string, repeat?: string): Promise<void> {
  await page.getByLabel('Aufgabe', { exact: true }).fill(title)
  await page.getByLabel('Fällig am').fill(due)
  if (repeat) {
    await page.getByRole('combobox', { name: 'Wiederholung' }).click()
    await page.getByRole('option', { name: repeat }).click()
  }
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).click()
}

test('create, complete, show done, routine and dashboard', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Aufgaben' }).click()

  await addTask(page, 'Turnbeutel waschen', day(0))
  await addTask(page, 'Elternbrief unterschreiben', day(-1))
  await addTask(page, 'Müll raus', day(0), 'Jede Woche am selben Wochentag')
  const list = page.getByRole('list', { name: 'Aufgabenliste' })
  await expect(list.getByRole('listitem')).toHaveCount(3)

  await page.getByRole('navigation').getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByRole('list', { name: 'Überfällig' })).toContainText(
    'Elternbrief unterschreiben'
  )
  await expect(page.getByRole('list', { name: 'Heute fällig' }).getByRole('listitem')).toHaveCount(
    2
  )

  await page.getByLabel('Turnbeutel waschen erledigt').click()
  await expect(page.getByRole('list', { name: 'Heute fällig' }).getByRole('listitem')).toHaveCount(
    1
  )

  await page.getByRole('navigation').getByRole('button', { name: 'Aufgaben' }).click()
  await page.getByLabel('Müll raus erledigt').click()
  // The routine comes back one week later.
  await expect(list.getByText('Müll raus')).toHaveCount(1)
  await expect(list.getByRole('listitem').filter({ hasText: 'Müll raus' })).toContainText(
    new Date(`${day(7)}T12:00:00`).toLocaleDateString('de-DE', {
      weekday: 'short',
      day: 'numeric',
      month: 'numeric'
    })
  )
  await expect(list.getByText('Turnbeutel waschen')).toHaveCount(0)

  await page.getByLabel('Erledigte anzeigen').click()
  await expect(list.getByText('Turnbeutel waschen')).toBeVisible()
  await expect(list.getByText('Müll raus')).toHaveCount(2)
  await app.close()
})

test('chat proposes a task that appears after confirmation', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
  await page.getByLabel('Nachricht').fill('Aufgabe: Laternenumzug vorbereiten')
  await page.getByRole('button', { name: 'Senden' }).click()
  const card = page.getByRole('region', { name: 'Vorschlag' })
  await expect(card).toContainText('Neue Aufgabe')
  await card.getByRole('button', { name: 'Bestätigen' }).click()
  await expect(card.getByRole('status')).toHaveText('Übernommen')
  await page.getByRole('navigation').getByRole('button', { name: 'Aufgaben' }).click()
  await expect(page.getByRole('list', { name: 'Aufgabenliste' })).toContainText(
    'Laternenumzug vorbereiten'
  )
  await app.close()
})

test('deleting a task asks in the app, and cancel keeps it', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Aufgaben' }).click()
  await addTask(page, 'Fahrrad flicken', day(1))
  const list = page.getByRole('list', { name: 'Aufgabenliste' })

  await page.getByRole('button', { name: 'Fahrrad flicken löschen' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('„Fahrrad flicken“ löschen?')
  // Cancel has the focus, so Enter never deletes by accident.
  await expect(dialog.getByRole('button', { name: 'Abbrechen' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(list).toContainText('Fahrrad flicken')

  await page.getByRole('button', { name: 'Fahrrad flicken löschen' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(0)
  await app.close()
})
