import { expect, test } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

test('appearance switches at once and survives a restart', async () => {
  const profile = await onboardedProfile()
  let app = await launch(profile)
  let page = await app.firstWindow()
  const html = page.locator('html')
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()

  const appearance = page.getByRole('radiogroup', { name: 'Erscheinungsbild' })
  await expect(appearance.getByRole('radio', { name: 'System' })).toBeChecked()
  await appearance.getByRole('radio', { name: 'Dunkel' }).click()
  await expect(html).toHaveClass(/\bdark\b/)
  // Title bar and native dialogs follow the choice too, not only the web content.
  await expect.poll(() => app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('dark')
  await app.close()

  app = await launch(profile)
  page = await app.firstWindow()
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)
  expect(await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('dark')
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()
  await page
    .getByRole('radiogroup', { name: 'Erscheinungsbild' })
    .getByRole('radio', { name: 'Hell' })
    .click()
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
  await expect.poll(() => app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('light')
  await app.close()
})

test('settings are grouped with a jump bar and use no native selects', async () => {
  const app = await launch(await onboardedProfile())
  const page = await app.firstWindow()
  await page.getByRole('navigation').getByRole('button', { name: 'Einstellungen' }).click()

  const jump = page.getByRole('navigation', { name: 'Bereiche der Einstellungen' })
  await jump.getByRole('link', { name: 'Familie' }).click()
  await expect(page.getByRole('region', { name: 'Familie' })).toBeInViewport()
  await expect(page.locator('select')).toHaveCount(0)

  await page.getByRole('combobox', { name: 'Wochentag' }).click()
  await page.getByRole('option', { name: 'Freitag' }).click()
  await expect(page.getByRole('combobox', { name: 'Wochentag' })).toHaveText('Freitag')
  await app.close()
})
