import { expect, finishPage, openDesk, openPanel, startCampaign, test, turnPage } from './fixtures'

test('a page finished on its day is sealed and pays more XP; a caught-up page gets the bland seal', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  // New runs begin a week back (Monday, Mar 9, for the pinned Wednesday, Mar 18): play the first page on its own day.
  await openDesk(page, '2026-03-09')
  await finishPage(page)
  const tip = page.getByRole('dialog', { name: /^Tip: / })
  if (await tip.isVisible()) await tip.getByRole('button', { name: 'Skip tutorial' }).click()

  const sealed = page.getByRole('img', { name: 'Sealed on its day' })
  const late = page.getByRole('img', { name: 'Page completed after its day' })
  await expect(sealed).toBeVisible()
  await expect(page.locator('.xp-toast')).toContainText(/\+11 XP \(1\.05x\)/)
  await expect(page.getByRole('note', { name: 'The next page, locked' })).toContainText('Unlocks at midnight')

  // Days later, the next page is caught up: base XP at today's multiplier (no seal today yet), never scolded.
  // Back on the finished page, turn to the next one.
  await openDesk(page, '2026-03-18')
  await page.getByRole('button', { name: 'Previous day' }).click()
  await turnPage(page)
  await finishPage(page)
  await expect(late).toBeVisible()
  await expect(page.locator('.xp-toast')).toContainText('+10 XP')

  const token = page.getByRole('button', { name: /Rank 1, 83 XP to rank 2/ })
  await expect(token).toBeVisible()
  await token.click()
  await expect(page.getByRole('menu', { name: 'Menu' })).toContainText('Rank 1 Newcomer')
  await page.keyboard.press('Escape')

  const keepsakes = await openPanel(page, 'Keepsakes')
  await expect(keepsakes.getByRole('listitem').filter({ hasText: /Reach rank 2\./ }).first()).toBeVisible()
  await page.keyboard.press('Escape')

  // The seal is saved: the calendar shows it after a reload.
  await page.reload()
  await page.getByRole('tab', { name: 'Calendar', exact: true }).click()
  // One seal per campaign replaces the checkmark: the first page on its day, the second late.
  await expect(page.getByRole('gridcell', { name: /: Completed on its day/ }).first()).toBeVisible()
  await expect(page.getByRole('gridcell', { name: /: Completed late/ }).first()).toBeVisible()
  await expect(page.locator('.cal-grid')).not.toContainText('✓')
})

test('the tutorial tips explain seals and XP the first time they appear', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  await openDesk(page, '2026-03-09')
  await finishPage(page)
  const tip = page.getByRole('dialog', { name: /^Tip: / })
  const seen: string[] = []
  for (let i = 0; i < 8 && (await tip.isVisible()); i++) {
    seen.push((await tip.getAttribute('aria-label'))!.slice(5))
    if (seen.at(-1) === 'XP for your Rank') await page.screenshot({ path: test.info().outputPath('xp-tip.png') })
    await tip.getByRole('button', { name: 'Got it' }).click()
    await page.waitForTimeout(150)
  }
  expect(seen).toContain('Sealed on its day')
  expect(seen).toContain('XP for your Rank')
  expect(seen.indexOf('Sealed on its day')).toBeLessThan(seen.indexOf('XP for your Rank'))
})
