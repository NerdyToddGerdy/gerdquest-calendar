import { exportAllCode, expect, finishPage, importCode, onFreshDesk, openDesk, startCampaign, test, openPanel } from './fixtures'

const shelfTab = (page: import('@playwright/test').Page) => page.getByRole('tab', { name: 'Shelf', exact: true })

test('finishing a page earns First light, shown by a toast and on the shelf, and survives export and import', async ({ page, browser, baseURL }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')

  await shelfTab(page).click()
  const first = page.getByRole('listitem').filter({ hasText: 'First light' })
  await expect(first).toHaveCount(0) // unearned achievements read as ???
  await expect(page.getByText('Finish a page.')).toBeVisible()
  // The next few locked ones show; the rest fold behind one tile that opens and closes in place.
  const more = page.getByRole('button', { name: /^\+\d+ more to find$/ })
  await expect(page.getByText('Finish The Lamp at Brightwatch.')).toHaveCount(0)
  await more.click()
  await expect(page.getByRole('button', { name: /Show fewer/ })).toHaveAttribute('aria-expanded', 'true')
  // Only campaigns on the desk show their own achievements: Brightwatch's, not The Stopped Year's or Santa's.
  await expect(page.getByText('Finish The Lamp at Brightwatch.')).toBeVisible()
  await expect(page.getByText(/The Stopped Year/)).toHaveCount(0)
  await expect(page.getByText(/Saving Santa/)).toHaveCount(0)
  await page.getByRole('tab', { name: 'Day', exact: true }).click()

  await finishPage(page)
  // One pop-up at a time (#170): the toast waits while the tutorial tip is open.
  const toast = page.getByRole('status').filter({ hasText: 'First light' })
  const tip = page.getByRole('dialog', { name: /^Tip: / })
  await expect(tip).toBeVisible()
  await expect(toast).toHaveCount(0)
  await tip.getByRole('button', { name: 'Skip tutorial' }).click()
  // The new-token toast from starting the campaign waited too, so it comes first.
  await page.getByRole('button', { name: 'Dismiss Wren Ashvale' }).click()
  await expect(toast).toBeVisible()

  await shelfTab(page).click()
  await expect(first).toContainText('Your first page is done')
  await expect(page.getByText('Finish a page.')).toHaveCount(0)

  const code = await exportAllCode(page)

  await onFreshDesk(browser, baseURL, async (other, problems) => {
    await importCode(other, code)
    await expect(other.getByRole('tab', { name: /Brightwatch/ })).toBeVisible()
    await shelfTab(other).click()
    await expect(other.getByRole('listitem').filter({ hasText: 'First light' })).toContainText('Your first page is done')
    expect(problems).toEqual([])
  })
})

test('starting a campaign grants the hero’s token, which sits top right and is picked in Keepsakes', async ({ page }) => {
  await openDesk(page)
  // Before any campaign, the token button holds the plain token.
  const token = page.getByRole('button', { name: /^Your token: plain token, plain border/ })
  await expect(token).toBeVisible()

  await startCampaign(page, 'The Lamp at Brightwatch')
  await expect(token).toBeVisible()

  // Top right of the bar: the last control in it.
  const bar = (await page.locator('.topbar').boundingBox())!
  const box = (await token.boundingBox())!
  expect(bar.x + bar.width - (box.x + box.width)).toBeLessThan(40)
  expect(box.width).toBeGreaterThanOrEqual(36)

  // The token opens a menu: Keepsakes, Settings, What's new (with the version), and Sign in last,
  // with links to what an account agrees to.
  await token.click()
  await expect(token).toHaveAttribute('aria-expanded', 'true')
  const menu = page.getByRole('menu', { name: 'Menu' })
  await expect(menu.getByRole('menuitem')).toHaveText([/^Keepsakes/, /^Share card/, /^Settings/, /^What’s new.*Version \d+\.\d+\.\d+/, /^Sign in/, 'terms', 'privacy page'])
  await expect(menu.getByRole('menuitem', { name: /^Keepsakes/ })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: /^Share card/ })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: /^Settings/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(token).toBeFocused()

  const dialog = await openPanel(page, 'Keepsakes')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('radio', { name: /Wren Ashvale/ })).toBeVisible() // earned by starting with Wren
  await expect(dialog.getByText('???').first()).toBeVisible() // unearned rims and emblems stay hidden
  await dialog.getByRole('radio', { name: /Wren Ashvale/ }).click()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Your token: Wren Ashvale, plain border/ })).toBeVisible()

  // The choice survives a reload.
  await page.reload()
  await expect(page.getByRole('button', { name: /^Your token: Wren Ashvale, plain border/ })).toBeVisible()
})

test('the Bookshelf shows one cover with spines either side and browses with arrows and keys', async ({ page }) => {
  await openDesk(page)
  const titles = ['The Lamp at Brightwatch', 'The Ember Road', 'The Halcyon Debt']
  for (const t of titles) {
    await startCampaign(page, t)
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Put it on the shelf' }).click()
  }
  await shelfTab(page).click()
  const group = page.getByRole('group', { name: 'Books on the shelf' })
  await expect(group).toBeVisible()

  // The centre book shows its cover; the others are spines with percentages.
  const front = group.locator('.book-front')
  const spines = group.locator('.book-spine')
  await expect(front).toHaveAttribute('aria-label', /% complete\./)
  await expect(spines).toHaveCount(2)
  await expect(group.locator('.spine-pct').first()).toHaveText(/^\d+%$/)
  const titleOf = async (label: string | null) => titles.find((t) => (label ?? '').startsWith(t))!
  // All three were shelved on the same pinned day, so read the order off the page: centre first, spines after.
  const first = await titleOf(await front.getAttribute('aria-label'))
  const second = await titleOf(await spines.nth(0).getAttribute('aria-label'))
  const third = await titleOf(await spines.nth(1).getAttribute('aria-label'))
  expect(new Set([first, second, third]).size).toBe(3)
  const centred = (t: string) => expect(front).toHaveAttribute('aria-label', new RegExp(`^${t} `))

  // At the first book there is no previous; the next book slides to the centre.
  const prev = group.getByRole('button', { name: 'Previous book' })
  const next = group.getByRole('button', { name: 'Next book' })
  await expect(prev).toBeDisabled()
  await next.click()
  await centred(second)
  await expect(prev).toBeEnabled()

  // Arrow keys move too, and stop at the ends (no wrapping).
  await next.focus()
  await page.keyboard.press('ArrowRight')
  await centred(third)
  await expect(next).toBeDisabled()
  await page.keyboard.press('ArrowRight')
  await centred(third)
  await page.keyboard.press('ArrowLeft')
  await centred(second)
  await expect(group.getByRole('status')).toContainText('Book 2 of 3')

  // A spine brings its book to the centre; the centre book opens the book card.
  await group.getByRole('button', { name: new RegExp(`^${first} .*Bring this book to the centre`) }).click()
  await centred(first)
  await front.click()
  await expect(page.getByRole('dialog', { name: new RegExp(first) })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Read the journal' })).toBeVisible()
})

test('Open stories shows each campaign on the desk as a small book that opens to its keepsakes', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Ember Road')
  await shelfTab(page).click()
  const section = page.getByRole('region', { name: 'Open stories' })
  await expect(page.getByRole('heading', { name: 'Keepsakes', exact: true })).toHaveCount(0)
  const book = section.getByRole('button', { name: /^The Ember Road \d{4}, \d+ of \d+ keepsakes\. Open this story\.$/ })
  await expect(book).toBeVisible()
  await expect(book).toContainText(/✦ \d+ of \d+ keepsakes/)
  await book.click()
  const dialog = page.getByRole('dialog', { name: /^The Ember Road \d{4}$/ })
  await expect(dialog.getByRole('heading', { name: 'Keepsakes' })).toBeVisible()
  await expect(dialog.locator('.keepsake').first()).toBeVisible()
  // Only the next keepsake to earn shows; the rest fold away and toggle open and shut.
  const locked = dialog.locator('.keepsake.locked:not(.more-to-find)')
  await expect(locked).toHaveCount(1)
  const more = dialog.getByRole('button', { name: /more to find/ })
  await more.click()
  await expect(locked).not.toHaveCount(1)
  await page.waitForTimeout(500)
  await page.screenshot({ path: test.info().outputPath('book-open.png') })
  await dialog.getByRole('button', { name: 'Show fewer' }).click()
  await expect(locked).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('an open story on the Shelf goes straight to its current page', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  await shelfTab(page).click()
  // Begun a week and a half back, nothing played: its current page is the first, not today.
  const go = page.getByRole('button', { name: /^The Lamp at Brightwatch: go to its page for / })
  await expect(go).toHaveText(/^Catch up: /)
  await go.click()
  await expect(page.getByRole('tab', { name: /The Lamp at Brightwatch/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('article.day').first()).toBeVisible()
  await expect(page.getByText(/page 1 of \d+, begun/)).toBeVisible()
})
