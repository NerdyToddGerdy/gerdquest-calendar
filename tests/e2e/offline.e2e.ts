import { expect, openDesk, startCampaign, test } from './fixtures'

// Offline play (issue #94): after one visit the desk and an already-started
// campaign open with no connection. Service workers are blocked in the other
// specs; this one turns them on.
test.use({ serviceWorkers: 'allow' })

test('after one visit, the desk and a started campaign open offline', async ({ page, context }) => {
  await openDesk(page)
  await startCampaign(page, 'The Ember Road')
  const title = await page.locator('article.day h2').first().textContent()

  // The worker takes over this first visit and keeps every pack the page has
  // loaded, including the ones fetched before it took over.
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15_000 })
  await page.waitForFunction(
    async () => {
      const fetched = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((url) => url.includes('/packs/'))
      const kept = new Set((await (await caches.open('gq-packs')).keys()).map((r) => r.url))
      return fetched.some((url) => url.includes('/packs/emberroad/')) && fetched.every((url) => kept.has(url))
    },
    null,
    { timeout: 15_000, polling: 250 },
  )

  await context.setOffline(true)
  await page.reload()
  const tab = page.getByRole('tab', { name: /The Ember Road/ })
  await expect(tab).toBeVisible()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('article.day h2').first()).toHaveText(title!)
  await expect(page.locator('article.day .narrative').first()).not.toBeEmpty()
  await expect(page.locator('.option-btn').first()).toBeVisible()
  // Still a full game offline: a lazily loaded screen opens too.
  await page.getByRole('button', { name: 'New campaign' }).click()
  await expect(page.getByRole('heading', { name: 'New campaign' })).toBeVisible()
  await context.setOffline(false)
})

test('no update notice on a first visit', async ({ page }) => {
  await openDesk(page)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15_000 })
  await expect(page.getByRole('region', { name: 'Update ready' })).toHaveCount(0)
})
