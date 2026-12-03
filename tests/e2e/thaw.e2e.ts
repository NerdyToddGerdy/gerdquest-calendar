import { expect, openDesk, test } from './fixtures'

// Letters Before the Thaw, the February campaign (#128): offered from February 1
// until March 7, starting on February 1, with 28 pages (29 in a leap year).

test('in February the event is highlighted and starts on February 1', async ({ page }) => {
  await openDesk(page, '2027-02-08')
  const btn = page.getByRole('button', { name: /^New campaign/ })
  await expect(btn).toHaveAccessibleName('New campaign (Letters Before the Thaw is here)')
  // January's grace week is over, so it is dressed for February.
  await expect(btn).toHaveClass(/festive-thaw/)
  await expect(btn).not.toHaveClass(/festive-newyear/)
  await btn.click()
  const event = page.getByRole('region', { name: 'February event: Letters Before the Thaw' })
  await expect(event).toContainText('starts on the 1st every year')
  await expect(event).toContainText('28 pages')
  await expect(event).toContainText('28 days left to start')
  await event.getByRole('button', { name: 'Play this event' }).click()
  await expect(page.getByText('Monday, Feb 1, 2027')).toBeVisible()

  await page.getByRole('button', { name: 'Choose Pip' }).click()
  await page.getByRole('button', { name: /^Yes, play as / }).click()
  await expect(page.getByRole('tab', { name: /Letters Before the Thaw/ })).toHaveAttribute('aria-selected', 'true')
  const day = page.locator('article.day').first()
  await expect(day.locator('h2')).toHaveText('The Post-House at Pennywick')
  await expect(day.getByRole('heading', { name: '1. Read the addresses' })).toBeVisible()
  await expect(day.getByRole('heading', { name: '2. Write a letter to yourself' })).toBeVisible()
})

test('a leap year has 29 pages, an ordinary year 28', async ({ page }) => {
  await openDesk(page, '2028-02-10')
  await page.getByRole('button', { name: /^New campaign/ }).click()
  const event = page.getByRole('region', { name: 'February event: Letters Before the Thaw' })
  await expect(event).toContainText('29 pages')
  // The window ends on March 7 either way: 27 days from the 10th in a leap year.
  await expect(event).toContainText('27 days left to start')
})

test('after March 7 it is gone until next February', async ({ page }) => {
  await openDesk(page, '2027-03-08')
  await page.getByRole('button', { name: 'New campaign' }).click()
  await expect(page.getByText('Letters Before the Thaw')).toHaveCount(0)
})

test('while January’s grace week overlaps, the button and the highlight lead with February', async ({ page }) => {
  await openDesk(page, '2027-02-03')
  const btn = page.getByRole('button', { name: /^New campaign/ })
  await expect(btn).toHaveClass(/festive-thaw/)
  await btn.click()
  const events = page.locator('.event-highlight')
  await expect(events.first()).toContainText('Letters Before the Thaw')
})
