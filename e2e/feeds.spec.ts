import { expect, test, type Page } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

async function openFeeds(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByRole('heading', { name: 'Weitere Kalender (.ics-Abos)' })).toBeVisible()
}

async function subscribe(page: Page, name: string, url: string): Promise<void> {
  await page.getByLabel('Name des Kalenders').fill(name)
  await page.getByLabel('Adresse (https://…)').fill(url)
  await page.getByRole('button', { name: 'Abonnieren' }).click()
}

test('a subscribed feed shows in the week view without a Google account', async () => {
  const app = await launch(await onboardedProfile(), { testFeeds: true })
  const page = await app.firstWindow()
  await expect(page.getByText('Kein Google-Kalender verbunden.')).toBeVisible()
  await openFeeds(page)
  await subscribe(page, 'Müllkalender', 'https://feeds.example.test/muell.ics')
  const feed = page.getByRole('listitem').filter({ hasText: 'Müllkalender' })
  await expect(feed).toContainText('feeds.example.test')
  await expect(feed).toContainText('Zuletzt abgerufen')
  // The address may carry a private token; only the host is shown back.
  await expect(feed).not.toContainText('muell.ics')

  await page.getByRole('navigation').getByRole('button', { name: 'Dashboard' }).click()
  const week = page.getByLabel('Termine der Woche')
  await expect(week).toContainText('Biotonne')
  await expect(week).toContainText('16:30 Schwimmverein')
  // Google is still missing, said quietly next to the feed events.
  await expect(page.getByText('Kein Google-Kalender verbunden.')).toBeVisible()
  await app.close()
})

test('unsafe addresses are refused with a German reason and nothing is saved', async () => {
  const app = await launch(await onboardedProfile(), { testFeeds: true })
  const page = await app.firstWindow()
  await openFeeds(page)
  await subscribe(page, 'Router', 'http://192.168.1.1/cal.ics')
  await expect(page.getByRole('alert')).toContainText('https://')
  await subscribe(page, 'Router', 'https://192.168.1.1/cal.ics')
  await expect(page.getByRole('alert')).toContainText('Heimnetz')
  await expect(page.getByRole('listitem').filter({ hasText: 'Router' })).toHaveCount(0)
  await app.close()
})

test('hide, rename-free refresh and remove a feed', async () => {
  const app = await launch(await onboardedProfile(), { testFeeds: true })
  const page = await app.firstWindow()
  await openFeeds(page)
  await subscribe(page, 'Müllkalender', 'https://feeds.example.test/muell.ics')
  const feed = page.getByRole('listitem').filter({ hasText: 'Müllkalender' })
  await feed.getByRole('switch', { name: 'Müllkalender anzeigen' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByLabel('Termine der Woche')).toHaveCount(0)

  await openFeeds(page)
  await feed.getByRole('switch', { name: 'Müllkalender anzeigen' }).click()
  await feed.getByRole('button', { name: 'Müllkalender aktualisieren' }).click()
  await expect(feed).toContainText('Zuletzt abgerufen')
  await feed.getByRole('button', { name: 'Müllkalender entfernen' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Entfernen' }).click()
  await expect(feed).toHaveCount(0)
  await app.close()
})
