import { exportAllCode, expect, startCampaign, openDesk, TODAY, test } from './fixtures'

// The move to the game's own address (ADR 0008), new side: a carry link from
// the old address opens the desk, asks, and brings the campaigns over. (The old
// side's notice is the same game built with VITE_MOVED_TO: tests/moved.test.tsx.)

test('a carry link brings the old address\'s campaigns over, after asking, and leaves no code behind', async ({ page, browser, baseURL }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  const code = await exportAllCode(page)

  const fresh = await browser.newContext({ baseURL })
  try {
    const other = await fresh.newPage()
    await other.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))
    await other.goto(`play/?today=${TODAY}#carry=${code}`)
    const ask = other.getByRole('dialog', { name: 'Bring your campaigns over?' })
    await expect(ask).toBeVisible()
    // The code is out of the address bar before anything else happens.
    expect(new URL(other.url()).hash).toBe('')
    await ask.getByRole('button', { name: 'Bring them over' }).click()
    const done = other.getByRole('dialog', { name: 'Your campaigns are here' })
    await expect(done).toBeVisible()
    await done.getByRole('button', { name: 'To my desk' }).click()
    await expect(other.getByRole('tab').filter({ hasText: /Brightwatch/ })).toHaveCount(1)
    // A reload doesn't ask again.
    await other.reload()
    await expect(other.getByRole('tab').filter({ hasText: /Brightwatch/ })).toHaveCount(1)
    await expect(other.getByRole('dialog', { name: 'Bring your campaigns over?' })).toHaveCount(0)
  } finally {
    await fresh.close()
  }
})

test('saying no leaves the desk empty', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}play/?today=${TODAY}#carry=GQC2.bm90aGluZw.00000000`)
  await page.getByRole('dialog', { name: 'Bring your campaigns over?' }).getByRole('button', { name: 'No, start fresh' }).click()
  await expect(page.getByRole('button', { name: 'New campaign' })).toBeVisible()
  await expect(page.getByRole('tab').filter({ hasText: /Brightwatch|Halcyon|Ember/ })).toHaveCount(0)
})
