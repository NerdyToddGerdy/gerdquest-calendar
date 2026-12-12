import { expect, openDesk, startCampaign, test, openPanel } from './fixtures'

// Phone top bar: the Day / Calendar / Shelf labels fit their buttons (a
// touch-size min-width once squeezed them until they overlapped), and dice
// sounds live in Settings there.
for (const width of [360, 390]) {
  test.describe(`a ${width}px phone`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true })

    test('fits every view label without overlap or scrolling', async ({ page }) => {
      await openDesk(page)
      await startCampaign(page, 'The Lamp at Brightwatch')
      const fit = await page.evaluate(() => {
        const sw = document.querySelector('.topbar .view-switch') as HTMLElement
        const buttons = [...sw.querySelectorAll('.segmented button')] as HTMLElement[]
        const boxes = buttons.map((b) => b.getBoundingClientRect())
        return {
          clipped: buttons.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent),
          overlaps: boxes.slice(1).some((b, i) => b.left < boxes[i].right - 0.5),
          scrolls: sw.scrollWidth > sw.clientWidth ? `${sw.scrollWidth}>${sw.clientWidth} ${buttons.map((b) => b.offsetWidth)}` : false,
        }
      })
      expect(fit).toEqual({ clipped: [], overlaps: false, scrolls: false })
    })

    test('turns dice sounds on and off from Settings', async ({ page }) => {
      await openDesk(page)
      await startCampaign(page, 'The Lamp at Brightwatch')
      await expect(page.locator('.topbar .sound-toggle')).toBeHidden()
      await openPanel(page, 'Settings')
      const box = page.getByRole('checkbox', { name: 'Dice sounds' })
      const was = await box.isChecked()
      await box.click()
      await expect(box).toBeChecked({ checked: !was })
    })
  })
}

test('Settings has a Feedback section whose links start an email to the contact address', async ({ page }) => {
  await openDesk(page)
  const settings = await openPanel(page, 'Settings')
  const feedback = settings.getByRole('region', { name: 'Feedback' })
  await expect(feedback.getByRole('heading', { name: 'Feedback' })).toBeVisible()
  for (const name of ['Share an idea', 'Report a problem', 'Anything else']) {
    await expect(feedback.getByRole('link', { name })).toHaveAttribute('href', /^mailto:toadimous\+calendarquest@gmail\.com\?subject=GerdQuest%20Calendar%20/)
  }
})
