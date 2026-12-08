import { expect, finishPage, openDesk, test, turnPage } from './fixtures'

// The outcome is the point of the page: after Accept result on a roll, and when
// a fight ends, the page brings the result into view and focuses it. On a phone
// the roll panel and the fight are tall, so this is where it matters most.

test.use({ viewport: { width: 390, height: 700 } })

test('a roll’s result and a fight’s result are brought into view as they happen', async ({ page }) => {
  // Six tutorial pages with rolls and a fight: more than the default 30 s on a busy CI worker.
  test.setTimeout(120_000)
  await openDesk(page)
  await page.getByRole('button', { name: 'Play the tutorial' }).click()
  const heading = page.locator('article.day h2').first()

  // Pages 1–2, then the first roll on page 3.
  for (let n = 0; n < 2; n++) {
    await finishPage(page)
    await turnPage(page)
  }
  await expect(heading).toHaveText('The Dice Decide')
  await page.locator('.step:not(.done) .option-btn:enabled').first().click()
  await page.getByRole('button', { name: 'Accept result' }).click()
  const result = page.locator('.step.done .result').first()
  await expect(result).toBeFocused()
  await expect(result).toBeInViewport({ ratio: 1 })

  await finishPage(page)
  for (let n = 0; n < 3; n++) {
    await turnPage(page)
    if ((await heading.textContent()) === 'A Small Fright') break
    await finishPage(page)
  }
  await expect(heading).toHaveText('A Small Fright')
  await finishPage(page)
  const fight = page.getByLabel('Fight result')
  await expect(fight).toBeFocused()
  await expect(fight).toBeInViewport({ ratio: 1 })
})
