import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { launch, onboardedProfile } from './helpers'

const PNG = readFileSync(join(__dirname, '../resources/icon.png')).toString('base64')
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF').toString('base64')

/** Fires the DOM events a real drag from the file manager produces, carrying one file. */
async function dropFile(page: Page, name: string, type: string, base64: string): Promise<void> {
  await page.evaluate(
    ({ name, type, base64 }) => {
      const dt = new DataTransfer()
      dt.items.add(
        new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name, { type })
      )
      const target = document.querySelector('main')!
      for (const kind of ['dragenter', 'dragover'])
        target.dispatchEvent(
          new DragEvent(kind, { bubbles: true, cancelable: true, dataTransfer: dt })
        )
      ;(window as unknown as { __dt: DataTransfer }).__dt = dt
    },
    { name, type, base64 }
  )
  // The overlay shows while a file hovers over the window.
  await expect(page.getByText('Zum Anhängen loslassen')).toBeVisible()
  await page.evaluate(() => {
    const dt = (window as unknown as { __dt: DataTransfer }).__dt
    document
      .querySelector('main')!
      .dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
  })
}

/** Strg+V with a screenshot in the clipboard. */
async function pasteImage(field: Locator): Promise<void> {
  await field.focus()
  await field.evaluate((el, base64) => {
    const dt = new DataTransfer()
    dt.items.add(
      new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], 'image.png', {
        type: 'image/png'
      })
    )
    el.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })
    )
  }, PNG)
}

test('a letter dropped on the dashboard opens the chat with it attached and a suggestion, unsent', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await expect(page.getByLabel('Was steht an?')).toBeVisible()
  await dropFile(page, 'elternbrief.pdf', 'application/pdf', PDF)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chat')
  await expect(page.getByRole('list', { name: 'Anhänge' })).toContainText('elternbrief.pdf')
  await expect(page.getByLabel('Nachricht')).toHaveValue(/Termine, Aufgaben/)
  await expect(page.getByText('Zum Anhängen loslassen')).toBeHidden()
  // Nothing goes out without the user pressing send.
  await expect(page.locator('[data-role="user"]')).toHaveCount(0)
  await app.close()
})

test('a dropped file that is not supported shows the reason and stays on the page', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
  await page.getByLabel('Nachricht').fill('mein Entwurf')
  await dropFile(
    page,
    'tool.exe',
    'application/octet-stream',
    Buffer.from('MZ not a document').toString('base64')
  )
  await expect(page.getByRole('alert')).toContainText('Nur Fotos')
  await expect(page.getByLabel('Nachricht')).toHaveValue('mein Entwurf')
  await app.close()
})

test('a pasted screenshot is attached, in the chat and from the dashboard', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await pasteImage(page.getByLabel('Was steht an?'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chat')
  await expect(page.getByRole('list', { name: 'Anhänge' }).getByRole('listitem')).toHaveCount(1)

  await pasteImage(page.getByLabel('Nachricht'))
  await expect(page.getByRole('list', { name: 'Anhänge' }).getByRole('listitem')).toHaveCount(2)
  await app.close()
})

test('pasting text still pastes text', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
  const field = page.getByLabel('Nachricht')
  await field.focus()
  await field.evaluate((el) => {
    const dt = new DataTransfer()
    dt.setData('text/plain', 'Hallo')
    el.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })
    )
  })
  await expect(page.getByRole('list', { name: 'Anhänge' })).toHaveCount(0)
  await app.close()
})

test('an e-mail file can be attached and sent like a document', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
  await page.getByLabel('Datei anhängen').setInputFiles({
    name: 'Ausflug.eml',
    mimeType: 'message/rfc822',
    buffer: Buffer.from('From: Schule <s@schule.de>\r\nSubject: Ausflug\r\n\r\nFreitag Zoo.')
  })
  await expect(page.getByRole('list', { name: 'Anhänge' })).toContainText('Ausflug.eml')
  await page.getByLabel('Nachricht').fill('Was steht drin?')
  await page.getByRole('button', { name: 'Senden' }).click()
  await expect(page.locator('[data-role="assistant"]')).toContainText('Test-Antwort')
  await expect(page.getByText('1 Anhang/Anhänge')).toBeVisible()
  await app.close()
})

test('typing while a file hovers does not leave the overlay stuck after the drag leaves', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Chat' }).click()
  await page.evaluate(() => {
    const dt = new DataTransfer()
    dt.items.add(new File(['x'], 'a.pdf', { type: 'application/pdf' }))
    ;(window as unknown as { __dt: DataTransfer }).__dt = dt
    document
      .querySelector('main')!
      .dispatchEvent(
        new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt })
      )
  })
  await expect(page.getByText('Zum Anhängen loslassen')).toBeVisible()
  // A re-render of the app while the drag is in progress (e.g. an upload finishing elsewhere).
  await page.getByLabel('Nachricht').fill('Hallo')
  await page.evaluate(() => {
    const dt = (window as unknown as { __dt: DataTransfer }).__dt
    document
      .querySelector('main')!
      .dispatchEvent(
        new DragEvent('dragleave', { bubbles: true, cancelable: true, dataTransfer: dt })
      )
  })
  await expect(page.getByText('Zum Anhängen loslassen')).toBeHidden()
  await app.close()
})

test('leaving the chat while a file hovers hides the overlay', async () => {
  const app = await launch(await onboardedProfile(), { testModel: true })
  const page = await app.firstWindow()
  await expect(page.getByLabel('Was steht an?')).toBeVisible()
  await page.evaluate(() => {
    const dt = new DataTransfer()
    dt.items.add(new File(['x'], 'a.pdf', { type: 'application/pdf' }))
    document
      .querySelector('main')!
      .dispatchEvent(
        new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt })
      )
  })
  await expect(page.getByText('Zum Anhängen loslassen')).toBeVisible()
  await page.keyboard.press('Escape')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Aufgaben' })
    .dispatchEvent('click')
  await expect(page.getByText('Zum Anhängen loslassen')).toBeHidden()
  await app.close()
})
