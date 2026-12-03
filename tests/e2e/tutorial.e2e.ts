import { expect, openDesk, test } from './fixtures'
import type { Page } from '@playwright/test'

// The tutorial (#149): a fresh desk offers it, it starts a week back so all
// seven pages are open, and its Congratulations card leads to the picker.

/** Play whatever is on the page until it is complete: hero hand-off, steps, rolls, the fight. */
async function playPage(page: Page) {
  const done = page.locator('.page-end.done')
  for (let i = 0; i < 40 && !(await done.isVisible()); i++) {
    const yes = page.getByRole('button', { name: /^Yes, play as / })
    const accept = page.getByRole('button', { name: 'Accept result' })
    const resolve = page.getByRole('button', { name: 'Resolve round' })
    const fight = page.getByRole('button', { name: /^(Roll round \d+|Begin the fight)$/ })
    const step = page.locator('.step:not(.done) .option-btn:enabled').first()
    const next = yes.or(accept).or(resolve).or(fight).or(step).or(done)
    await expect(next.first()).toBeVisible()
    for (const b of [yes, accept, resolve, fight, step]) {
      if (await b.first().isVisible()) {
        await b.first().click()
        break
      }
    }
  }
  await expect(done).toBeVisible()
}

test('a fresh desk offers the tutorial, with a way to skip it', async ({ page }) => {
  await openDesk(page)
  await expect(page.getByRole('button', { name: 'Play the tutorial' })).toBeVisible()
  await page.getByRole('button', { name: 'Skip to choosing a campaign' }).click()
  await expect(page.getByRole('heading', { name: 'New campaign' })).toBeVisible()
  // It stays in New campaign for anyone who wants it later, in its own section apart from the campaigns.
  const section = page.getByRole('region', { name: 'Tutorial: A Week at the Desk' })
  await expect(section.getByRole('button', { name: 'Play the tutorial' })).toBeVisible()
  await expect(page.locator('.campaign-pick').filter({ hasText: 'A Week at the Desk' })).toHaveCount(0)
  // And there's a way back to the desk at the top.
  await page.getByRole('button', { name: '‹ Back to desk' }).click()
  await expect(page.getByRole('heading', { name: 'New campaign' })).toHaveCount(0)
})

test('plays all seven pages in one sitting, then Congratulations leads to the picker', async ({ page }) => {
  // Seven pages with rolls: well over the default 30 s on a busy CI worker.
  test.setTimeout(120_000)
  await openDesk(page)
  await page.getByRole('button', { name: 'Play the tutorial' }).click()
  const tab = page.getByRole('tab', { name: /A Week at the Desk/ })
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText(/page 1 of 7, begun/)).toBeVisible()
  const heading = page.locator('article.day h2').first()
  await expect(heading).toHaveText('Welcome to the Calendar')

  const titles = ['Welcome to the Calendar', 'A Busy Morning', 'The Dice Decide', 'Market Day', 'Dressing for the Road', 'A Small Fright', 'A Rest, and Then the End']
  let lotterySeen = false
  for (let n = 0; n < titles.length; n++) {
    await expect(heading).toHaveText(titles[n])
    // Seven days in a row always take in a Sunday: the lottery shows its result plainly.
    const lottery = page.getByRole('button', { name: 'Play the lottery (d6)' })
    if (await lottery.isVisible()) {
      await lottery.click()
      await expect(page.getByLabel('Lottery result')).toContainText(/You (win|lose) \d+/)
      await expect(page.getByLabel('Lottery result')).toContainText(/rolled [1-6] on a d6/)
      lotterySeen = true
    }
    if (titles[n] === 'A Small Fright') {
      // Before the fight, each enemy shows its health in full.
      await expect(page.locator('.step.combat .enemy').first()).toContainText(/Health (\d+) of \1/)
      // Every foe has a picture: on its card, and standing in the scene facing the hero.
      await expect(page.locator('.step.combat .enemy .foe-portrait svg').first()).toBeVisible()
      await expect(page.locator('article.day .scene .scene-actor')).toHaveCount(2)
    }
    await playPage(page)
    if (titles[n] === 'A Small Fright') {
      // When the fight ends, its result is plain to see.
      const result = page.getByLabel('Fight result')
      await expect(result).toContainText(/Victory!|Defeated/)
      await expect(result).toContainText(/Health \d+ of \d+/)
    }
    await page.getByRole('button', { name: /^Turn to the next page|^Next day/ }).first().click()
    await expect(page.locator('article.day')).toHaveCount(1)
  }

  expect(lotterySeen).toBe(true)

  // After the last page: Congratulations, not "Your tale is done".
  await expect(page.getByRole('heading', { name: 'Congratulations' })).toBeVisible()
  await expect(page.getByText('Your tale is done')).toHaveCount(0)
  // Finishing it earns A practice week, and with it the brass-pin dice (toasts queue, so step through them).
  const practice = page.getByRole('status').filter({ hasText: 'A practice week' })
  for (let i = 0; i < 6 && !(await practice.isVisible()); i++) await page.getByRole('button', { name: /^Dismiss / }).first().click()
  await expect(practice).toBeVisible()
  await page.getByRole('button', { name: 'Choose your first campaign' }).click()
  await expect(page.getByRole('heading', { name: 'New campaign' })).toBeVisible()

  // The practice week left the desk for the Bookshelf: starting a campaign works and the desk shows only that.
  await page.getByRole('button', { name: /^The Lamp at Brightwatch/ }).click()
  await page.getByRole('button', { name: /^(Begin|Choose )/ }).first().click()
  await page.getByRole('button', { name: /^Yes, play as / }).click()
  await expect(page.getByRole('tab', { name: /Lamp at Brightwatch/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /A Week at the Desk/ })).toHaveCount(0)
})
