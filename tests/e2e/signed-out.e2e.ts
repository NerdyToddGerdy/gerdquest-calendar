import { expect, openDesk, startCampaign, TODAY, test } from './fixtures'

// A sign-in that ran out (#2): the desk gives way to a "You've been signed
// out" screen, so the account's campaigns aren't played on unaware. The device
// keeps them until that account signs in again, or the player leaves them.

test('a sign-in that ran out hides the desk behind a signed-out screen, until the player chooses', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  // What auth.ts records when the sign-in service refuses the refresh token.
  await page.evaluate(() => localStorage.setItem('gerdquest.auth.lapsed', JSON.stringify({ email: 'wren@example.test', sub: 'sub-1' })))
  await page.goto(`play/?today=${TODAY}`)

  const notice = page.getByRole('alert').filter({ hasText: 'You’ve been signed out' })
  await expect(notice).toBeVisible()
  await expect(notice).toContainText('wren@example.test')
  await expect(page.getByRole('button', { name: 'Sign in again' })).toBeVisible()
  // No campaigns while signed out.
  await expect(page.getByRole('tab', { name: /The Lamp at Brightwatch/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Bookshop' })).toHaveCount(0)

  // Playing without the account takes a second step, then leaves an empty desk.
  await page.getByRole('button', { name: 'Play without an account instead' }).click()
  await page.getByRole('button', { name: 'Remove them and play without an account' }).click()
  await expect(page.getByRole('button', { name: 'Bookshop' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /The Lamp at Brightwatch/ })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('gerdquest.auth.lapsed'))).toBeNull()
})
