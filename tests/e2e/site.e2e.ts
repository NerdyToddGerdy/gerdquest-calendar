import { expect, openDesk, startCampaign, test } from './fixtures'

test.describe('landing without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('renders its content, metadata and a call to action that leads to play/', async ({ page, baseURL }) => {
    await page.goto('')
    await expect(page).toHaveTitle(/^GerdQuest Calendar/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your tabletop adventure, every day')
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /one page per real day/)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /GerdQuest Calendar/)
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /.+/)
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og\.png$/)
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
    const cta = page.locator('#cta')
    await expect(cta).toHaveText('Start playing')
    expect(new URL((await cta.getAttribute('href'))!, page.url()).href).toBe(`${baseURL}play/`)
  })
})

test.describe('landing with JavaScript', () => {
  test('a returning player with saves goes to play/, and ?stay keeps the landing page', async ({ page }) => {
    await openDesk(page)
    await startCampaign(page, 'The Lamp at Brightwatch')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('questender.slots')!).length)).toBe(1)

    await page.goto('')
    await expect(page).toHaveURL(/\/gerdquest-calendar\/play\/$/)
    await expect(page.getByRole('tab', { name: /Brightwatch/ })).toBeVisible()

    await page.goto('?stay')
    await expect(page).toHaveURL(/\/gerdquest-calendar\/\?stay$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your tabletop adventure, every day')
  })

  test('a first-time visitor stays on the landing page and the CTA opens the desk', async ({ page }) => {
    await page.goto('')
    await page.locator('#cta').click()
    await expect(page).toHaveURL(/\/gerdquest-calendar\/play\/$/)
    await expect(page.getByRole('button', { name: 'Play the tutorial' })).toBeVisible()
  })
})

test('the landing hero card shows the real date, and it is not fixed at 24', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 2, 18, 12, 0, 0) })
  await page.goto('?stay')
  await expect(page.locator('#leaf-num')).toHaveText('18')
  await expect(page.locator('#leaf-head')).toHaveText('Wednesday \u00b7 Mar')
})

test('a bogus path gets the 404 page with status 404', async ({ page }) => {
  const response = await page.goto('definitely-not-a-page')
  expect(response?.status()).toBe(404)
  await expect(page).toHaveTitle(/Page not found/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("This page isn't on the calendar")
  await expect(page.getByRole('link', { name: 'Open your desk' })).toHaveAttribute('href', '/gerdquest-calendar/play/')
  await expect(page.locator('link[rel="stylesheet"][href$="site.css"]')).toHaveAttribute('href', '/gerdquest-calendar/site.css')
})

test('privacy and terms pages load', async ({ page }) => {
  await page.goto('privacy.html')
  await expect(page).toHaveTitle(/Privacy/)
  await page.goto('terms.html')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms of use')
})

test('the game title in the desk links back to the start page', async ({ page }) => {
  await page.goto('play/')
  await page.getByRole('link', { name: 'GerdQuest Calendar' }).first().click()
  await expect(page).toHaveURL(/\/gerdquest-calendar\/\?stay$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('on a phone the desk still has a way back to the start page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('play/')
  await expect(page.locator('.topbar .brand')).toBeHidden()
  const home = page.getByRole('link', { name: 'Back to the start page' })
  await expect(home).toBeVisible()
  const box = (await home.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(32)
  expect(box.height).toBeGreaterThanOrEqual(40)
  await home.click()
  await expect(page).toHaveURL(/\/gerdquest-calendar\/\?stay$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('the store address opens the Bookshop in the game, and the address tidies itself', async ({ page }) => {
  await page.goto('store/')
  await expect(page.getByRole('heading', { level: 1, name: 'Bookshop' })).toBeVisible()
  await expect(page).toHaveURL(/\/play\/$/)
  // Every campaign is on a shelf, with a badge; looks are earned, never sold.
  await expect(page.getByRole('heading', { name: 'Campaigns' })).toBeVisible()
  await expect(page.locator('.shop-badge.free').first()).toBeVisible()
  await expect(page.getByText('earned by playing, never sold')).toBeVisible()
  // Back to the desk, and the Bookshop button opens it again.
  await page.getByRole('button', { name: /Back to desk/ }).click()
  await page.getByRole('button', { name: /^Bookshop/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Bookshop' })).toBeVisible()
})
