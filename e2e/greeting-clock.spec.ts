import { expect, test } from '@playwright/test'
import { launch, onboardedProfile } from './helpers'

test('dashboard greeting changes with the clock while the page stays open', async () => {
  const app = await launch(await onboardedProfile())
  try {
    const page = await app.firstWindow()
    await page.clock.install({ time: new Date(2026, 0, 15, 17, 59, 30) })
    // Reload so the dashboard mounts with its timer on the controlled clock.
    await page.reload()
    const clock = page.getByRole('banner')
    const heading = page.getByRole('heading', { level: 1 })
    await expect(clock).toContainText('17:59')
    await expect(heading).toHaveText(/^Hallo,/)

    await page.clock.fastForward(30_000)
    await expect(clock).toContainText('18:00')
    await expect(heading).toHaveText(/^Guten Abend,/)
  } finally {
    await app.close()
  }
})
