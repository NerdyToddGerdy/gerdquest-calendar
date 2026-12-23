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
      // At rest: a holiday Bookshop button swings now and then, and measures up to 4px wider mid-swing.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const fit = await page.evaluate(async () => {
        // Measure the real font, not the fallback it replaces.
        await document.fonts.ready
        const sw = document.querySelector('.topbar .view-switch') as HTMLElement
        const buttons = [...sw.querySelectorAll('.segmented button')] as HTMLElement[]
        const boxes = buttons.map((b) => b.getBoundingClientRect())
        // Room left beside the last button. Machines measure text a pixel or two apart, so a fit with none
        // to spare passes here and fails on the release (0.76.7): ask for it now.
        const spare = sw.getBoundingClientRect().right - Math.max(...[...sw.children].map((c) => c.getBoundingClientRect().right))
        return {
          tight: spare < 2 ? `${spare}px to spare` : false,
          clipped: buttons.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent),
          overlaps: boxes.slice(1).some((b, i) => b.left < boxes[i].right - 0.5),
          scrolls: sw.scrollWidth > sw.clientWidth ? `${sw.scrollWidth}>${sw.clientWidth} ${buttons.map((b) => b.offsetWidth)}` : false,
        }
      })
      expect(fit).toEqual({ tight: false, clipped: [], overlaps: false, scrolls: false })
    })

    test('opens Feedback from the top bar, which stays on one line', async ({ page }) => {
      await openDesk(page)
      await startCampaign(page, 'The Lamp at Brightwatch')
      const bar = page.locator('.topbar')
      expect(await bar.evaluate((b) => b.scrollWidth <= b.clientWidth)).toBe(true)
      await bar.getByRole('button', { name: 'Feedback' }).click()
      const panel = page.getByRole('dialog', { name: 'Feedback' })
      await expect(panel.getByRole('textbox', { name: 'Your message' })).toBeVisible()
      await panel.getByRole('button', { name: 'Close feedback' }).click()
      await expect(panel).toHaveCount(0)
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

test('Settings → Feedback sends a message, with an email only when ticked, and confirms it is not shared', async ({ page }) => {
  const sent: unknown[] = []
  await page.route('https://feedback.e2e.invalid/v1/feedback', async (route) => {
    sent.push(JSON.parse(route.request().postData() ?? '{}'))
    await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
  })
  await openDesk(page)
  const settings = await openPanel(page, 'Settings')
  const feedback = settings.getByRole('region', { name: 'Feedback' })

  // Nothing typed: the message field says so, and nothing is sent.
  await feedback.getByRole('button', { name: 'Send feedback' }).click()
  await expect(feedback.getByRole('alert')).toHaveText(/Write a message first/)
  await expect(feedback.getByRole('textbox', { name: 'Your message' })).toBeFocused()

  // The email box and "OK to reach out" only appear once "Include my email" is ticked.
  await expect(feedback.getByRole('textbox', { name: 'Your email' })).toHaveCount(0)
  await expect(feedback.getByRole('checkbox', { name: 'OK to reach out to me about this' })).toHaveCount(0)
  await expect(feedback).toContainText('never shared with anyone else')

  await feedback.getByRole('radio', { name: 'A problem' }).check()
  await feedback.getByRole('textbox', { name: 'Your message' }).fill('The dice sound plays twice.')
  await feedback.getByRole('checkbox', { name: 'Include my email' }).check()
  await feedback.getByRole('textbox', { name: 'Your email' }).fill('player@example.com')
  await feedback.getByRole('checkbox', { name: 'OK to reach out to me about this' }).check()
  await page.waitForTimeout(3100) // the server drops anything sent faster than a person could
  await feedback.getByRole('button', { name: 'Send feedback' }).click()

  await expect(feedback.getByRole('status')).toContainText('Thank you! Your feedback was sent.')
  await expect(feedback.getByRole('status')).toContainText('never shared with anyone else')
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({ kind: 'problem', message: 'The dice sound plays twice.', email: 'player@example.com', contactOk: true })
  expect(sent[0]).not.toHaveProperty('website')

  // Sending again keeps the email choice; unticking it hides the email fields and leaves them out entirely.
  await feedback.getByRole('button', { name: 'Send more feedback' }).click()
  await expect(feedback.getByRole('checkbox', { name: 'Include my email' })).toBeChecked()
  await feedback.getByRole('checkbox', { name: 'Include my email' }).uncheck()
  await expect(feedback.getByRole('textbox', { name: 'Your email' })).toHaveCount(0)
  await feedback.getByRole('textbox', { name: 'Your message' }).fill('Love the papers.')
  await page.waitForTimeout(3100)
  await feedback.getByRole('button', { name: 'Send feedback' }).click()
  await expect(feedback.getByRole('status')).toContainText('sent without your email')
  expect(sent[1]).not.toHaveProperty('email')
  expect(sent[1]).not.toHaveProperty('contactOk')
})
