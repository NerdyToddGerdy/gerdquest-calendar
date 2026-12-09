import type { Page } from '@playwright/test'
import { CAMPAIGNS, expect, finishPage, openDesk, startCampaign, test } from './fixtures'

/** Animations still in play that a person asking for reduced motion would notice: endless loops or anything longer than a blink. */
async function movingAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .filter((a) => {
        const t = a.effect?.getComputedTiming()
        return !!t && (t.iterations === Infinity || Number(t.duration) > 50)
      })
      .map((a) => {
        const target = a.effect instanceof KeyframeEffect ? (a.effect.target as Element | null) : null
        return `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'animation'} on ${target?.tagName.toLowerCase()}.${target?.className}`
      }),
  )
}

test('reduced motion: no looping or lengthy animation on the desk or a scene page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDesk(page)
  expect(await movingAnimations(page)).toEqual([])

  // A campaign with a scene (water, snow or stars).
  await startCampaign(page, CAMPAIGNS[1].title)
  await expect(page.locator('article.day')).toBeVisible()
  expect(await movingAnimations(page)).toEqual([])

  await finishPage(page)
  expect(await movingAnimations(page)).toEqual([])
})
