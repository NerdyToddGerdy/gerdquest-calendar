// Scenes move a little (src/ui/sceneMotion.ts): only when the device and the
// player allow it, and only while on screen.
import { expect, openDesk, openPanel, startCampaign, test } from './fixtures'

test('characters move, stop off screen, and stop for good when turned off in Settings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 })
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  const scene = page.locator('.day .scene')
  await scene.scrollIntoViewIfNeeded()
  await expect(scene).toHaveClass(/scene-moving/)
  await expect(scene.locator('.idle-breathe').first()).toHaveCSS('animation-name', 'breathe')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(scene).not.toHaveClass(/scene-moving/)
  await page.evaluate(() => window.scrollTo(0, 0))
  // Room for the menu beside the welcome message.
  await page.setViewportSize({ width: 1280, height: 900 })

  await openPanel(page, 'Settings')
  await page.getByRole('checkbox', { name: 'Scene motion' }).uncheck()
  await page.keyboard.press('Escape')
  await scene.scrollIntoViewIfNeeded()
  await expect(scene).not.toHaveClass(/scene-moving/)
  await page.reload()
  await expect(scene).toBeVisible()
  await expect(scene).not.toHaveClass(/scene-moving/)
})

test('a device that asks for less motion gets still scenes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  await expect(page.locator('.day .scene')).toBeVisible()
  await expect(page.locator('.scene-moving')).toHaveCount(0)
})
