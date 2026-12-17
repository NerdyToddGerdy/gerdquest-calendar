// The 3D physics dice (packages/dice, src/ui/dice3d.ts): a roll is thrown
// across the roll panel, the result stays hidden until the dice land, and
// players who ask for reduced motion get the flat die straight away.
import { expect, openDesk, openPanel, startCampaign, test } from './fixtures'

test.use({ dice3d: true })

test('a check is thrown as 3D dice, and the result shows once they land', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  // Note what the panel shows the moment the dice are thrown. Watched from
  // inside the page, as however briefly they fly (a slow machine shows the
  // result after 6s regardless), the panel must hide the result meanwhile.
  await page.evaluate(() => {
    const w = window as unknown as { inAir?: unknown }
    new MutationObserver((_, obs) => {
      const p = document.querySelector('.roll-panel.rolling')
      if (!p) return
      w.inAir = {
        dieOpacity: getComputedStyle(p.querySelector('.die-face')!).opacity,
        highlighted: p.querySelectorAll('.band-scale li.hit').length,
      }
      obs.disconnect()
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
  })
  await page.locator('.option-btn').first().click()

  const panel = page.locator('.roll-panel')
  await expect.poll(() => page.evaluate(() => (window as unknown as { inAir?: unknown }).inAir)).toEqual({ dieOpacity: '0', highlighted: 0 })
  // The dice are drawn on a canvas (on a slow machine it may still be loading).
  await expect(page.locator('.dice-layer canvas')).toHaveCount(1, { timeout: 20_000 })

  await expect(panel).not.toHaveClass(/\brolling\b/, { timeout: 15_000 })
  await expect(panel.locator('.die-face')).toHaveCSS('opacity', '1')
  await expect(panel.locator('.die-num')).toHaveText(/^\d+$/)
  // The dice stay on the table, past the old 6s deadline, until the next click.
  await page.waitForTimeout(6_500)
  await expect(page.locator('.dice-layer')).toHaveClass(/\bon\b/)
  await page.getByRole('button', { name: 'Accept result' }).click()
  await expect(page.locator('.dice-layer')).not.toHaveClass(/\bon\b/)
  await expect(panel).toHaveCount(0)
})

test('with reduced motion there is no throw: the result shows at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  await page.locator('.option-btn').first().click()

  const panel = page.locator('.roll-panel')
  await expect(panel.locator('.die-num')).toHaveText(/^\d+$/)
  await expect(panel).not.toHaveClass(/\brolling\b/)
  await expect(page.locator('.dice-layer')).toHaveCount(0)
})

test('Settings can turn 3D dice off', async ({ page }) => {
  await openDesk(page)
  await page.evaluate(() => localStorage.setItem('questender.dice3d', 'on'))
  await openPanel(page, 'Settings')
  const toggle = page.getByRole('checkbox', { name: 'Throw dice in 3D' })
  await expect(toggle).toBeChecked()
  await toggle.uncheck()
  expect(await page.evaluate(() => localStorage.getItem('questender.dice3d'))).toBe('off')
  await page.keyboard.press('Escape')
  await startCampaign(page, 'The Lamp at Brightwatch')
  await page.locator('.option-btn').first().click()
  await expect(page.locator('.roll-panel .die-num')).toHaveText(/^\d+$/)
  await expect(page.locator('.roll-panel')).not.toHaveClass(/\brolling\b/)
  await expect(page.locator('.dice-layer')).toHaveCount(0)
})
