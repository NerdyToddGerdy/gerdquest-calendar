import { CAMPAIGNS, exportAllCode, expect, importCode, onFreshDesk, openDesk, openPanel, startCampaign, test } from './fixtures'

test.describe('many campaign tabs', () => {
  for (const [name, size] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]] as const) {
    test(`six campaigns stay reachable on ${name}`, async ({ page, browser, baseURL }) => {
      test.setTimeout(90_000)
      await page.setViewportSize(size)
      // A desk can start at most 3 free year-round campaigns, but one made from two
      // devices' saves keeps every run (the limits only stop new starts). So: two
      // other devices start 3 and 2, and this desk imports both. In December, so the
      // sixth tab can be Saving Santa, in a monthly space.
      const codeFrom = async (titles: readonly string[]) => {
        let code = ''
        await onFreshDesk(browser, baseURL, async (other) => {
          for (const t of titles) await startCampaign(other, t)
          code = await exportAllCode(other)
        })
        return code
      }
      const titles = CAMPAIGNS.map((c) => c.title)
      const [first, second] = [await codeFrom(titles.slice(0, 3)), await codeFrom(titles.slice(3))]
      await openDesk(page, '2026-12-02')
      await importCode(page, first)
      await expect(page.locator('.tabs').getByRole('tab')).toHaveCount(3)
      await openPanel(page, 'Settings')
      await page.getByRole('button', { name: /^Import a save/ }).click()
      const dialog = page.getByRole('dialog', { name: 'Import a save' })
      await dialog.getByRole('textbox', { name: 'Paste a save code' }).fill(second)
      await dialog.getByRole('button', { name: 'Open this code' }).click()
      await expect(page.locator('.tabs').getByRole('tab')).toHaveCount(5)
      await page.getByRole('button', { name: /^New campaign/ }).click()
      await page.getByRole('region', { name: /Saving Santa/ }).getByRole('button', { name: 'Play this event' }).click()
      await page.getByRole('button', { name: /^Choose / }).first().click()
      await page.getByRole('button', { name: /^Yes, play as / }).click()
      // The first-visit tip can sit over the tab strip on a phone; close the tutorial as a player would.
      await page.getByRole('dialog', { name: 'Tip: One page a day' }).getByRole('button', { name: 'Skip tutorial' }).click()

      const tabs = page.locator('.tabs').getByRole('tab')
      await expect(tabs).toHaveCount(6)
      const strip = page.locator('.tabs')
      const fits = () => strip.evaluate((el) => ({ over: el.scrollWidth > el.clientWidth + 1, page: document.documentElement.scrollWidth > window.innerWidth }))

      expect((await fits()).page).toBe(false)
      // The selected tab is in view.
      await expect(tabs.and(page.locator('[aria-selected=true]'))).toBeInViewport({ ratio: 0.9 })

      if (name === 'desktop') {
        // Wide screens wrap instead of scrolling: every tab is visible at once.
        expect((await fits()).over).toBe(false)
        for (let i = 0; i < 6; i++) await expect(tabs.nth(i)).toBeInViewport({ ratio: 0.9 })
      } else {
        // Phones scroll sideways, with a visible cue and a way to scroll back.
        expect((await fits()).over).toBe(true)
        await tabs.first().click()
        await expect(page.getByRole('button', { name: 'Scroll tabs right' })).toBeVisible()
        await tabs.last().click()
        await expect(tabs.last()).toBeInViewport({ ratio: 0.9 })
        await expect(page.getByRole('button', { name: 'Scroll tabs left' })).toBeVisible()
        const before = await strip.evaluate((el) => el.scrollLeft)
        await page.getByRole('button', { name: 'Scroll tabs left' }).click()
        await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBeLessThan(before)
        await tabs.first().focus()
        await page.keyboard.press('Enter')
        await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
        await expect(tabs.first()).toBeInViewport({ ratio: 0.9 })
      }
    })
  }
})
