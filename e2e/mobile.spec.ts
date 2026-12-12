import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

interface FakeNotion {
  rows: Map<
    string,
    {
      pageId: string
      title: string
      done: boolean
      fbId: string
      assignee: string
      due: string | null
    }
  >
  archived: Set<string>
  add: (fields: { title: string; assignee?: string }) => Promise<unknown>
  edit: (pageId: string, fields: { title?: string; due?: string }) => Promise<void>
  breakSchema: () => void
  dropped: () => boolean
}

/** Runs in the main process against the in-memory Notion table, playing a parent on the phone. */
const phone = <T>(
  app: ElectronApplication,
  fn: (notion: FakeNotion, arg: string) => T | Promise<T>,
  arg = ''
): Promise<T> =>
  app.evaluate(
    async (_electron, [body, a]) => {
      const notion = (globalThis as unknown as { __fakeNotion: FakeNotion }).__fakeNotion
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      return new Function('notion', 'arg', `return (${body})(notion, arg)`)(notion, a)
    },
    [fn.toString(), arg] as const
  ) as Promise<T>

/** Consent, Notion login (fake), then leaves the guide without the phone check. */
async function turnOn(page: Page): Promise<void> {
  await page.getByLabel('Ich habe das gelesen und bin einverstanden').click()
  await page
    .getByRole('region', { name: 'App wählen' })
    .getByRole('button', { name: 'Weiter' })
    .click()
  await page.getByRole('button', { name: 'Mit Notion verbinden' }).click()
  await page
    .getByRole('region', { name: 'Handy verbinden' })
    .getByRole('button', { name: 'Weiter' })
    .click()
  await page.getByRole('button', { name: 'Später testen' }).click()
}

test('set up mobile access, sync both ways, report bad rows, repair columns and end it', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')

  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await page.getByLabel('Aufgabe', { exact: true }).fill('Turnbeutel waschen')
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).click()

  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByRole('list', { name: 'Was übertragen wird' })).toContainText(
    'Notion speichert diese Daten in den USA'
  )
  // Without consent nothing can be connected and nothing leaves the machine.
  const next = page
    .getByRole('region', { name: 'App wählen' })
    .getByRole('button', { name: 'Weiter' })
  await expect(next).toBeDisabled()
  expect(await phone(app, (n) => n.rows.size)).toBe(0)
  await turnOn(page)
  await expect(
    page.getByRole('status').filter({ hasText: 'Mobiler Zugriff ist an' })
  ).toContainText(/Letzter Abgleich: \d/)
  expect(await phone(app, (n) => [...n.rows.values()].map((r) => r.title))).toEqual([
    'Turnbeutel waschen'
  ])

  await phone(app, async (n) => {
    await n.add({ title: 'Geschenk kaufen' })
    await n.add({ title: 'Oma anrufen', assignee: 'Oma' })
  })
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(page.getByRole('list', { name: 'Hinweise zum Abgleich' })).toContainText(
    '„Oma anrufen“ wurde nicht übernommen: Unbekannte Zuständigkeit: Oma.'
  )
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
  await expect(
    page.getByText('bleibt in Ihrem Notion, bis Sie sie dort selbst löschen')
  ).toBeVisible()
  await page.getByLabel('Kopie in Notion entfernen').click()
  await page.getByRole('button', { name: 'Beenden', exact: true }).click()
  await expect(page.getByRole('region', { name: 'App wählen' })).toBeVisible()
  expect(await phone(app, (n) => n.dropped())).toBe(true)
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await expect(list).toContainText('Geschenk kaufen')
  await app.close()
})

test('a conflict stays visible until dismissed; a parent rename reaches Notion; ending keeps the copy if asked', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')

  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await page.getByLabel('Aufgabe', { exact: true }).fill('Turnbeutel waschen')
  await page.getByRole('combobox', { name: 'Zuständig' }).click()
  await page.getByRole('option', { name: 'Elternteil A' }).click()
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).click()
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await turnOn(page)
  await expect(
    page.getByRole('status').filter({ hasText: 'Mobiler Zugriff ist an' })
  ).toContainText(/Letzter Abgleich: \d/)

  // Same title changed on the desktop first, then on the phone: Notion is newer and wins.
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await page.getByRole('button', { name: 'Turnbeutel waschen bearbeiten' }).click()
  await page.getByLabel('Aufgabe', { exact: true }).fill('Sportbeutel waschen')
  await page.getByRole('button', { name: 'Änderungen speichern' }).click()
  await expect(page.getByRole('button', { name: 'Sportbeutel waschen bearbeiten' })).toBeVisible()
  await phone(app, async (n) => {
    const row = [...n.rows.values()][0]!
    await new Promise((r) => setTimeout(r, 5))
    await n.edit(row.pageId, { title: 'Turnbeutel packen' })
  })
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  const notices = page.getByRole('list', { name: 'Hinweise zum Abgleich' })
  await expect(notices).toContainText(
    'Titel wurde am Rechner („Sportbeutel waschen“) und in Notion („Turnbeutel packen“) geändert. Übernommen: Notion.'
  )
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(page.getByRole('status')).not.toContainText('läuft gerade')
  await expect(notices).toBeVisible()
  await page.getByRole('button', { name: 'Hinweise ausblenden' }).click()
  await expect(notices).toHaveCount(0)

  const nameA = page.getByLabel('Name Elternteil 1')
  await nameA.fill('Annika')
  await page.getByRole('button', { name: 'Namen speichern' }).click()
  await expect
    .poll(() => phone(app, (n) => [...n.rows.values()].map((r) => r.assignee)))
    .toEqual(['Annika'])

  await page.getByRole('button', { name: 'Mobilen Zugriff beenden' }).click()
  await page.getByLabel('Kopie in Notion entfernen').click()
  await page.getByRole('button', { name: 'Beenden', exact: true }).click()
  await expect(page.getByRole('region', { name: 'App wählen' })).toBeVisible()
  expect(await phone(app, (n) => n.dropped())).toBe(false)
  await app.close()
})

const openedLinks = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(() => [...(globalThis as unknown as { __openedLinks: string[] }).__openedLinks])

test('the guide: app choice, signup link, phone steps with a local QR code, instruction, sharing and the phone check', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  const names = page.getByLabel('Name Elternteil 1')
  await names.fill('Anna')
  await page.getByLabel('Name Elternteil 2').fill('Ben')
  await page.getByRole('button', { name: 'Namen speichern' }).click()

  const apps = page.getByRole('radiogroup', { name: 'Handy-App' })
  await expect(apps.getByRole('radio', { name: 'Claude' })).toHaveAttribute('aria-checked', 'true')
  await expect(apps).toContainText('Empfohlen')
  // Keyboard: arrows move the choice like a native radio group.
  await apps.getByRole('radio', { name: 'Claude' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(apps.getByRole('radio', { name: 'ChatGPT (OpenAI)' })).toBeFocused()
  await expect(apps.getByRole('radio', { name: 'ChatGPT (OpenAI)' })).toHaveAttribute(
    'aria-checked',
    'true'
  )
  await apps.getByRole('radio', { name: 'Gemini (Google)' }).click()
  await expect(apps).toContainText('keinen eingebauten Notion-Connector')
  await page.getByLabel('Ich habe das gelesen und bin einverstanden').click()
  await page
    .getByRole('region', { name: 'App wählen' })
    .getByRole('button', { name: 'Weiter' })
    .click()

  await page.getByRole('button', { name: 'Noch kein Notion-Konto? Kostenlos anlegen' }).click()
  await expect.poll(() => openedLinks(app)).toEqual(['https://www.notion.so/signup'])
  await page.getByRole('button', { name: 'Mit Notion verbinden' }).click()

  const phoneStep = page.getByRole('region', { name: 'Handy verbinden' })
  await expect(phoneStep.getByRole('list', { name: 'Schritte für Gemini (Google)' })).toContainText(
    'Google Workspace'
  )
  // Gemini gets the database itself; rendered in the page, never fetched.
  await expect(phoneStep.getByRole('img', { name: /Family Brain – Aufgaben/ })).toBeVisible()
  await expect(phoneStep.getByLabel('Anweisung für das Handy')).toHaveCount(0)

  await phoneStep.getByRole('radio', { name: 'Claude' }).click()
  await expect(
    phoneStep.getByRole('img', { name: 'QR-Code: Connectoren in Claude öffnen' })
  ).toBeVisible()
  await phoneStep.getByRole('button', { name: 'Anweisung kopieren' }).click()
  await expect(phoneStep.getByRole('button', { name: 'Kopiert' })).toBeVisible()
  const copied = await app.evaluate(({ clipboard }) => clipboard.readText())
  for (const part of [
    'Family Brain – Aufgaben',
    '„Anna“',
    '„Ben“',
    'Gemeinsam',
    'vor jeder Änderung'
  ])
    expect(copied).toContain(part)

  await phoneStep.getByRole('button', { name: 'Datenbank in Notion zum Teilen öffnen' }).click()
  await expect
    .poll(() => openedLinks(app))
    .toEqual(['https://www.notion.so/signup', 'https://www.notion.so/family-brain-aufgaben-e2e'])
  await phoneStep.getByLabel('Mit dem zweiten Elternteil geteilt').click()
  await phoneStep.getByRole('button', { name: 'Weiter' }).click()

  const check = page.getByRole('region', { name: 'Kurz prüfen' })
  await check.getByRole('button', { name: 'Jetzt prüfen' }).click()
  await expect(check.getByRole('status')).toContainText('Noch keine neue Aufgabe aus Notion')
  await phone(app, (n) => n.add({ title: 'Test vom Handy', assignee: 'Gemeinsam' }))
  await check.getByRole('button', { name: 'Jetzt prüfen' }).click()
  await expect(check.getByRole('status')).toContainText('Angekommen: „Test vom Handy“')
  await check.getByRole('button', { name: 'Testaufgabe wieder löschen' }).click()
  await expect(check).toContainText('Die Testaufgabe ist wieder gelöscht.')
  await check.getByRole('button', { name: 'Fertig' }).click()

  const done = page.getByRole('list', { name: 'Einrichtung', exact: true })
  await expect(done).toContainText('Handy geprüft: erledigt')
  await expect(done).toContainText('Zweites Elternteil geteilt: erledigt')
  await page.getByRole('navigation').getByRole('button', { name: 'Aufgaben' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aufgaben')
  await expect(page.getByText('Test vom Handy')).toHaveCount(0)
  await app.close()
})

test('reopening the guide starts at the phone steps without a new login; the checklist survives a restart', async () => {
  const profile = await onboardedProfile()
  let app = await launch(profile, { testNotion: true })
  let page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await turnOn(page)
  await page.getByRole('button', { name: 'Einrichtungs-Hilfe öffnen' }).click()
  const phoneStep = page.getByRole('region', { name: 'Handy verbinden' })
  await expect(phoneStep).toBeVisible()
  await phoneStep.getByRole('radio', { name: 'ChatGPT (OpenAI)' }).click()
  await expect(
    phoneStep.getByRole('list', { name: 'Schritte für ChatGPT (OpenAI)' })
  ).toContainText('Apps & Connectoren')
  await phoneStep.getByLabel('Mit dem zweiten Elternteil geteilt').click()
  await phoneStep.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Später testen' }).click()
  await app.close()

  // The fake Notion login lives in memory only, so the restart is checked on what was saved.
  app = await launch(profile, { testNotion: true })
  page = await app.firstWindow()
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as {
            api: { settings: { get: () => Promise<{ mobileGuide: unknown }> } }
          }
        ).api.settings
          .get()
          .then((s) => s.mobileGuide)
      )
    )
    .toMatchObject({ app: 'chatgpt', partnerShared: true, tested: false })
  await app.close()
})

test('a quiet hint under "Aufgaben" leads to the guide while mobile access is off and can be closed for good', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  const hint = page.getByRole('region', { name: 'Auf dem Handy nutzen' })
  await expect(hint).toContainText('Aufgaben auch unterwegs auf dem Handy nutzen?')
  await hint.getByRole('button', { name: 'Einrichten' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen')
  await expect(page.getByRole('region', { name: 'App wählen' })).toBeInViewport()

  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await hint.getByRole('button', { name: 'Hinweis ausblenden' }).click()
  await expect(hint).toHaveCount(0)
  await page.reload()
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aufgaben')
  await expect(hint).toHaveCount(0)
  // The guide itself stays reachable.
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByRole('region', { name: 'App wählen' })).toBeVisible()
  await app.close()
})

test('no hint under "Aufgaben" once mobile access is on', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await turnOn(page)
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aufgaben')
  await expect(page.getByRole('region', { name: 'Auf dem Handy nutzen' })).toHaveCount(0)
  await app.close()
})

test('leaving the settings mid-guide keeps what was ticked; ending mobile access clears the checklist', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Ich habe das gelesen und bin einverstanden').click()
  await page
    .getByRole('region', { name: 'App wählen' })
    .getByRole('button', { name: 'Weiter' })
    .click()
  await page.getByRole('button', { name: 'Mit Notion verbinden' }).click()
  const phoneStep = page.getByRole('region', { name: 'Handy verbinden' })
  await phoneStep.getByLabel('Mit dem zweiten Elternteil geteilt').click()
  // Away without finishing the guide, then back: the app-wide settings must already know.
  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  const checklist = page.getByRole('list', { name: 'Einrichtung', exact: true })
  await expect(checklist).toContainText('Zweites Elternteil geteilt: erledigt')
  await page.getByRole('button', { name: 'Einrichtungs-Hilfe öffnen' }).click()
  await expect(
    phoneStep.getByRole('button', { name: 'Datenbank in Notion zum Teilen öffnen' })
  ).toBeEnabled()
  await phoneStep.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Später testen' }).click()

  await page.getByRole('button', { name: 'Mobilen Zugriff beenden' }).click()
  await page.getByRole('button', { name: 'Beenden', exact: true }).click()
  await expect(page.getByRole('region', { name: 'App wählen' })).toBeVisible()
  // A new Notion database starts with an empty checklist.
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as {
            api: { settings: { get: () => Promise<{ mobileGuide: unknown }> } }
          }
        ).api.settings
          .get()
          .then((s) => s.mobileGuide)
      )
    )
    .toMatchObject({ tested: false, partnerShared: false })
  await app.close()
})

test('the phone check names a sync problem instead of claiming nothing arrived', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Ich habe das gelesen und bin einverstanden').click()
  await page
    .getByRole('region', { name: 'App wählen' })
    .getByRole('button', { name: 'Weiter' })
    .click()
  await page.getByRole('button', { name: 'Mit Notion verbinden' }).click()
  await page
    .getByRole('region', { name: 'Handy verbinden' })
    .getByRole('button', { name: 'Weiter' })
    .click()
  await phone(app, (n) => n.breakSchema())
  const check = page.getByRole('region', { name: 'Kurz prüfen' })
  await check.getByRole('button', { name: 'Jetzt prüfen' }).click()
  await expect(check.getByRole('alert')).toContainText('Spalten verändert')
  await expect(check).not.toContainText('Noch keine neue Aufgabe')
  await app.close()
})

test('coming back while the Notion login is still open shows the wait instead of a second login', async () => {
  const app = await launch(await onboardedProfile(), { testNotion: true })
  const page = await app.firstWindow()
  const nav = page.getByRole('navigation')
  await app.evaluate(() => {
    const g = globalThis as { __notionLoginGate?: Promise<void>; __openLogin?: () => void }
    g.__notionLoginGate = new Promise((resolve) => (g.__openLogin = resolve))
  })
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Ich habe das gelesen und bin einverstanden').click()
  await page
    .getByRole('region', { name: 'App wählen' })
    .getByRole('button', { name: 'Weiter' })
    .click()
  await page.getByRole('button', { name: 'Mit Notion verbinden' }).click()
  await expect(page.getByRole('button', { name: 'Warte auf Browser …' })).toBeDisabled()

  await nav.getByRole('button', { name: 'Aufgaben' }).click()
  await nav.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByRole('region', { name: 'Notion verbinden' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Warte auf Browser …' })).toBeDisabled()

  await app.evaluate(() => (globalThis as { __openLogin?: () => void }).__openLogin?.())
  // The login finishes in the background; the next look at the app shows mobile access on.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('status').filter({ hasText: 'Mobiler Zugriff ist an' })).toBeVisible()
  await app.close()
})
