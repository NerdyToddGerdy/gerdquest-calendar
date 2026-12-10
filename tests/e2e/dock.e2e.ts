import { expect, openDesk, startCampaign, test } from './fixtures'

// The hero dock on phones and tablets: the hero's token and key numbers in a bar locked to
// the bottom of the screen; tapping it slides up the full sheet.
const SHOTS = process.env.DOCK_SHOTS

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('keeps the hero in a bottom bar that opens to the full sheet', async ({ page }) => {
    await openDesk(page)
    await startCampaign(page, 'The Lamp at Brightwatch')

    const bar = page.locator('.dock-bar')
    await expect(bar).toBeVisible()
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
    await expect(bar).toContainText('Health')
    await expect(bar).toContainText('Attack')
    const box = (await bar.boundingBox())!
    expect(Math.round(box.y + box.height)).toBe(844)
    // The full sheet stays out of reach until opened.
    await expect(page.getByRole('heading', { name: 'Abilities' })).toBeHidden()
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/dock-closed.png` })

    await bar.click()
    await expect(bar).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('heading', { name: 'Abilities' })).toBeVisible()
    if (SHOTS) {
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${SHOTS}/dock-open.png` })
    }

    await page.keyboard.press('Escape')
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
    await expect(bar).toBeFocused()
    await expect(page.getByRole('heading', { name: 'Abilities' })).toBeHidden()
    if (SHOTS) {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${SHOTS}/dock-dark.png` })
    }
  })
})

test.describe('on a tablet', () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true })

  test('keeps the hero in a bottom bar, like a phone', async ({ page }) => {
    await openDesk(page)
    await startCampaign(page, 'The Lamp at Brightwatch')

    const bar = page.locator('.dock-bar')
    await expect(bar).toBeVisible()
    await expect(bar).toContainText('Health')
    const box = (await bar.boundingBox())!
    expect(Math.round(box.y + box.height)).toBe(1180)
    expect(Math.round(box.width)).toBe(820)
    await expect(page.getByRole('heading', { name: 'Abilities' })).toBeHidden()
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/dock-tablet.png` })

    await bar.click()
    await expect(page.getByRole('heading', { name: 'Abilities' })).toBeVisible()
    if (SHOTS) {
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${SHOTS}/dock-tablet-open.png` })
    }
  })
})

test('wide screens keep the sheet beside the page, with no dock', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  await expect(page.locator('.dock-bar')).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Abilities' })).toBeVisible()
})
