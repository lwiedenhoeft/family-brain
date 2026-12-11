import { expect, test } from '@playwright/test'
import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch, onboardedProfile } from './helpers'

test('create a backup, choose auto folder, copy log', async () => {
  const out = mkdtempSync(join(tmpdir(), 'fb-out-'))
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await app.evaluate(({ dialog }, dir) => {
    dialog.showSaveDialog = (async () => ({
      canceled: false,
      filePath: `${dir}/manual.zip`
    })) as typeof dialog.showSaveDialog
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths: [dir]
    })) as typeof dialog.showOpenDialog
  }, out)
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()

  await page.getByRole('button', { name: 'Backup erstellen' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Backup gespeichert' })).toContainText(
    'manual.zip'
  )
  expect(existsSync(join(out, 'manual.zip'))).toBe(true)

  await page.getByRole('button', { name: 'Ordner wählen' }).click()
  await expect(page.getByText(`Ordner: ${out}`)).toBeVisible()
  await expect(page.getByText(/^Letztes Backup: \d/)).toBeVisible()
  expect(readdirSync(out).filter((f) => f.startsWith('family-brain-auto-'))).toHaveLength(1)

  await page.getByRole('button', { name: 'Log kopieren' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Log kopiert' })).toBeVisible()
  expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toContain('Family Brain')
  await app.close()
})

test('invalid backup is rejected', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await app.evaluate(
    ({ dialog }, file) => {
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: [file]
      })) as typeof dialog.showOpenDialog
    },
    join(__dirname, '../resources/icon.png')
  )
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: 'Backup laden' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Backup laden' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'kein gültiges' })).toBeVisible()
  await app.close()
})
