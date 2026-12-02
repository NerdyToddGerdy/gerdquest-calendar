import { exportAllCode, expect, finishPage, importCode, openDesk, startCampaign, test, openPanel } from './fixtures'

const shelfTab = (page: import('@playwright/test').Page) => page.getByRole('tab', { name: 'Shelf', exact: true })

test('finishing a page earns First light, shown by a toast and on the shelf, and survives export and import', async ({ page, browser, baseURL }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')

  await shelfTab(page).click()
  const first = page.getByRole('listitem').filter({ hasText: 'First light' })
  await expect(first).toHaveCount(0) // unearned achievements read as ???
  await expect(page.getByText('Finish a page.')).toBeVisible()
  // Only campaigns on the desk show their own achievements: Brightwatch's, not The Stopped Year's or Santa's.
  await expect(page.getByText('Finish The Lamp at Brightwatch.')).toBeVisible()
  await expect(page.getByText(/The Stopped Year/)).toHaveCount(0)
  await expect(page.getByText(/Saving Santa/)).toHaveCount(0)
  await page.getByRole('tab', { name: 'Day', exact: true }).click()

  await finishPage(page)
  await expect(page.getByRole('status').filter({ hasText: 'First light' })).toBeVisible()

  await shelfTab(page).click()
  await expect(first).toContainText('Your first page is done')
  await expect(page.getByText('Finish a page.')).toHaveCount(0)

  const code = await exportAllCode(page)

  const fresh = await browser.newContext({ baseURL })
  try {
    await fresh.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
    const other = await fresh.newPage()
    const problems: string[] = []
    other.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    other.on('pageerror', (e) => problems.push(e.message))
    await openDesk(other)
    await importCode(other, code)
    await expect(other.getByRole('tab', { name: /Brightwatch/ })).toBeVisible()
    await shelfTab(other).click()
    await expect(other.getByRole('listitem').filter({ hasText: 'First light' })).toContainText('Your first page is done')
    expect(problems).toEqual([])
  } finally {
    await fresh.close()
  }
})

test('starting a campaign grants the hero’s token, which sits top right and is picked in Customize', async ({ page }) => {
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

  // The token opens a menu: Customize, Settings, What's new (with the version), and Sign in last.
  await token.click()
  await expect(token).toHaveAttribute('aria-expanded', 'true')
  const menu = page.getByRole('menu', { name: 'Menu' })
  await expect(menu.getByRole('menuitem')).toHaveText([/^Customize/, /^Settings/, /^What’s new.*Version \d+\.\d+\.\d+/, /^Sign in/])
  await expect(menu.getByRole('menuitem', { name: /^Customize/ })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: /^Settings/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(token).toBeFocused()

  const dialog = await openPanel(page, 'Customize')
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
