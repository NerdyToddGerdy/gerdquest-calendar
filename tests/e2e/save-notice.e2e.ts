import { expect, openDesk, startCampaign, test } from './fixtures'

// A full (or blocked) browser storage: the player hears that play isn't saved,
// and Try again saves it once there's room.
test('says when play can’t be saved, and saves it on Try again', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if ((window as { full?: boolean }).full) throw new DOMException('full', 'QuotaExceededError')
      real.call(this, k, v)
    }
  })
  await openDesk(page)
  const notice = page.getByRole('region', { name: 'Not saved' })
  await page.evaluate(() => void ((window as { full?: boolean }).full = true))
  await startCampaign(page, 'The Lamp at Brightwatch')
  await expect(notice).toContainText('isn’t saved')
  await notice.getByRole('button', { name: 'Try again' }).click()
  await expect(notice).toBeVisible()
  await page.evaluate(() => void ((window as { full?: boolean }).full = false))
  await notice.getByRole('button', { name: 'Try again' }).click()
  await expect(notice).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('tab', { name: /The Lamp at Brightwatch/ })).toBeVisible()
})
