import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { launch, onboardedProfile } from './helpers'

async function openChat(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
}

async function say(page: Page, text: string): Promise<void> {
  await page.getByLabel('Nachricht').fill(text)
  await page.getByRole('button', { name: 'Senden' }).click()
}

test('no key shows a German error and keeps the message', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await openChat(page)
  await say(page, 'Hallo')
  await expect(page.getByRole('alert')).toContainText('kein Key gespeichert')
  await expect(page.getByLabel('Nachricht')).toHaveValue('Hallo')
  await page.getByRole('button', { name: 'Zu den Einstellungen' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen')
  await openChat(page)
  await expect(page.getByLabel('Nachricht')).toHaveValue('Hallo')
  await app.close()
})

test('proposal is written only after confirmation', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await openChat(page)
  await say(page, 'Merk dir: Kinderärztin ist Dr. Yilmaz')

  const card = page.getByRole('region', { name: 'Vorschlag' })
  await expect(card).toContainText('Dr. Yilmaz')
  // A readable preview, not a monospace code block.
  await expect(card.locator('pre')).toHaveCount(0)
  await page.getByRole('navigation').getByRole('button', { name: 'Wissen' }).click()
  await page.getByLabel('Wissen durchsuchen').fill('Yilmaz')
  await expect(page.getByText('Keine Treffer.')).toBeVisible()

  // The chat survives a detour to another section; the card is still pending.
  await openChat(page)
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page
    .getByLabel('Vorschlag bearbeiten')
    .fill('# Merkzettel\n\nKinderärztin: Dr. Yilmaz, Tel. 0123')
  await page.getByRole('button', { name: 'Bestätigen' }).click()
  await expect(page.getByRole('region', { name: 'Vorschlag' }).getByRole('status')).toHaveText(
    'Übernommen'
  )

  await page.getByRole('navigation').getByRole('button', { name: 'Wissen' }).click()
  await page.getByLabel('Wissen durchsuchen').fill('0123')
  await expect(page.getByRole('list', { name: 'Suchergebnisse' })).toContainText('Merkzettel')
  await app.close()
})

test('discard writes nothing', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await openChat(page)
  await say(page, 'Merk dir: Geheimnis 42')
  await page.getByRole('button', { name: 'Verwerfen' }).click()
  await expect(page.getByRole('region', { name: 'Vorschlag' }).getByRole('status')).toHaveText(
    'Verworfen'
  )
  await page.getByRole('navigation').getByRole('button', { name: 'Wissen' }).click()
  await page.getByLabel('Wissen durchsuchen').fill('Geheimnis')
  await expect(page.getByText('Keine Treffer.')).toBeVisible()
  await app.close()
})

test('auto-approve applies own instructions but not after an attachment', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Lokale Änderungen ohne Rückfrage übernehmen').click()

  await openChat(page)
  await say(page, 'Merk dir: Turnbeutel am Dienstag')
  await expect(page.getByRole('region', { name: 'Vorschlag' }).getByRole('status')).toHaveText(
    'Automatisch übernommen'
  )

  await page.getByLabel('Datei anhängen').setInputFiles(join(__dirname, '../resources/icon.png'))
  await expect(page.getByRole('list', { name: 'Anhänge' })).toContainText('icon.png')
  await say(page, 'Merk dir: aus dem Brief')
  const fromUpload = page.getByRole('region', { name: 'Vorschlag' }).nth(1)
  await expect(fromUpload.getByRole('button', { name: 'Bestätigen' })).toBeVisible()
  // Why it asks despite auto-approve must be visible, not only implied.
  await expect(fromUpload).toContainText('Aus externem Inhalt – Bestätigung nötig')
  await app.close()
})

test('unsupported attachment is rejected', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await openChat(page)
  await page.getByLabel('Datei anhängen').setInputFiles({
    name: 'tool.exe',
    mimeType: 'image/png',
    buffer: Buffer.from('MZ\x90\x00not an image')
  })
  await expect(page.getByRole('alert')).toContainText('Nur Fotos')
  await app.close()
})

test('profile names and selection persist', async () => {
  const profile = await onboardedProfile()
  let app = await launch(profile)
  let page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Name Elternteil 1').fill('Anna')
  await page.getByRole('button', { name: 'Namen speichern' }).click()
  const who = page.getByRole('radiogroup', { name: 'Wer schreibt?' })
  // One click, no dropdown: every family member is visible in the header.
  await expect(who.getByRole('radio')).toHaveText(['Anna', 'Elternteil B', 'Gemeinsam'])
  await who.getByRole('radio', { name: 'Anna' }).click()
  await expect(who.getByRole('radio', { name: 'Anna' })).toBeChecked()
  await app.close()

  app = await launch(profile)
  page = await app.firstWindow()
  await expect(
    page.getByRole('radiogroup', { name: 'Wer schreibt?' }).getByRole('radio', { name: 'Anna' })
  ).toBeChecked()
  await app.close()
})
