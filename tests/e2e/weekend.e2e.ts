import { expect, finishPage, openDesk, test } from './fixtures'

// Opening the desk on a Sunday shows the weekend page as one Sat – Sun range,
// not Sunday alone, even once that weekend page is finished (the view date
// snaps back to the page's first day).
test('opening on a Sunday shows the whole weekend', async ({ page }) => {
  // The Ember Road opens on a weekend page; start it this Saturday.
  await openDesk(page, '2026-03-21')
  await page.getByRole('button', { name: 'New campaign' }).click()
  await page.getByRole('button', { name: /^The Ember Road/ }).click()
  await page.locator('label[for="start-2026-03-21"]').click()
  const begin = page.getByRole('button', { name: 'Begin', exact: true })
  const choose = page.getByRole('button', { name: /^Choose / }).first()
  await expect(begin.or(choose)).toBeVisible()
  await (await begin.isVisible() ? begin : choose).click()
  await page.getByRole('button', { name: /^Yes, play as / }).click()
  await finishPage(page)

  const heading = page.locator('.datebar h2')
  await openDesk(page, '2026-03-22')
  // The heading's name is the full range; the short phone form (#179) is hidden from screen readers.
  await expect(heading).toHaveAccessibleName('Sat, Mar 21 – Sun, Mar 22, 2026')
})
