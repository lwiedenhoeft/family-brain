import { expect, test, type ElectronApplication } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

interface FakeNotion {
  rows: Map<string, { title: string; done: boolean; fbId: string }>
  archived: Set<string>
  add: (fields: { title: string; assignee?: string }) => Promise<unknown>
  breakSchema: () => void
  dropped: () => boolean
}

/** Runs in the main process against the in-memory Notion table, playing a parent on the phone. */
const phone = <T>(app: ElectronApplication, fn: (notion: FakeNotion, arg: string) => T | Promise<T>, arg = ''): Promise<T> =>
  app.evaluate(
    async (_electron, [body, a]) => {
      const notion = (globalThis as unknown as { __fakeNotion: FakeNotion }).__fakeNotion
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      return new Function('notion', 'arg', `return (${body})(notion, arg)`)(notion, a)
    },
    [fn.toString(), arg] as const
  ) as Promise<T>

test('set up mobile access, sync both ways, report bad rows, repair columns and end it', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')

  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await page.getByLabel('Aufgabe', { exact: true }).fill('Turnbeutel waschen')
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).click()

  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByRole('list', { name: 'Was übertragen wird' })).toContainText('Notion speichert diese Daten in den USA')
  const setup = page.getByRole('button', { name: 'Mobilen Zugriff einrichten' })
  await expect(setup).toBeDisabled()
  expect(await phone(app, (n) => n.rows.size)).toBe(0)
  await page.getByLabel('Ich habe das gelesen und bin einverstanden').click()
  await setup.click()
  await expect(page.getByRole('status').filter({ hasText: 'Mobiler Zugriff ist an' })).toContainText(/Letzter Abgleich: \d/)
  expect(await phone(app, (n) => [...n.rows.values()].map((r) => r.title))).toEqual(['Turnbeutel waschen'])

  await phone(app, async (n) => {
    await n.add({ title: 'Geschenk kaufen' })
    await n.add({ title: 'Oma anrufen', assignee: 'Oma' })
  })
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(page.getByRole('list', { name: 'Hinweise zum Abgleich' })).toContainText('„Oma anrufen“ wurde nicht übernommen: Unbekannte Zuständigkeit: Oma.')
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  const list = page.getByRole('list', { name: 'Aufgabenliste' })
  await expect(list).toContainText('Geschenk kaufen')
  await expect(list).not.toContainText('Oma anrufen')

  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await phone(app, (n) => n.breakSchema())
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(page.getByRole('alert')).toContainText('Spalten der Aufgaben-Datenbank verändert')
  await page.getByRole('button', { name: 'Spalten wiederherstellen' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)

  await page.getByRole('button', { name: 'Mobilen Zugriff beenden' }).click()
  await page.getByLabel('Kopie in Notion entfernen').click()
  await expect(page.getByText('bleibt in Ihrem Notion, bis Sie sie dort selbst löschen')).toBeVisible()
  await page.getByLabel('Kopie in Notion entfernen').click()
  await page.getByRole('button', { name: 'Beenden', exact: true }).click()
  await expect(setup).toBeVisible()
  expect(await phone(app, (n) => n.dropped())).toBe(true)
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await expect(list).toContainText('Geschenk kaufen')
  await app.close()
})
