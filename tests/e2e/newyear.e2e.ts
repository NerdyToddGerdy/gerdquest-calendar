import { expect, openDesk, test } from './fixtures'

// The Stopped Year, the January campaign (#127): offered from January 1 until
// February 7, starting on January 1, with resolutions on the first page.

test('in January the event is highlighted and starts on January 1', async ({ page }) => {
  await openDesk(page, '2027-01-02')
  const btn = page.getByRole('button', { name: /^New campaign/ })
  await expect(btn).toHaveAccessibleName('New campaign (The Stopped Year is here)')
  // Dressed for January, not December.
  await expect(btn).toHaveClass(/festive-newyear/)
  await expect(btn).not.toHaveClass(/festive-santa/)
  await btn.click()
  const event = page.getByRole('region', { name: 'New Year event: The Stopped Year' })
  await expect(event).toContainText('starts on the 1st every year')
  await expect(event).toContainText('37 days left to start')
  await event.getByRole('button', { name: 'Play this event' }).click()
  await expect(page.getByText('Friday, Jan 1, 2027')).toBeVisible()

  await page.getByRole('button', { name: 'Choose Dunstan' }).click()
  await page.getByRole('button', { name: /^Yes, play as / }).click()
  await expect(page.getByRole('tab', { name: /The Stopped Year/ })).toHaveAttribute('aria-selected', 'true')
  const day = page.locator('article.day').first()
  await expect(day.locator('h2')).toHaveText('The Thirteenth Stroke')
  await expect(day.getByRole('heading', { name: '1. Write your resolutions' })).toBeVisible()
  // The threshold step offers two lettered choices.
  await expect(day.getByRole('button', { name: /^A\) Knock at the clockmaker/ })).toBeVisible()
  await expect(day.getByRole('button', { name: /^B\) Carry the gifts the old way/ })).toBeVisible()
})

test('after February 7 it is gone until next January', async ({ page }) => {
  await openDesk(page, '2027-02-08')
  await page.getByRole('button', { name: 'New campaign' }).click()
  await expect(page.getByText('The Stopped Year')).toHaveCount(0)
})
