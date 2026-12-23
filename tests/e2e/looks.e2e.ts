import { expect, openDesk, openPanel, startCampaign, test } from './fixtures'

// Page paper, page edge and dice are chosen once for the whole desk, like the
// token: a look earned in one campaign dresses every campaign.

test('a look picked in Keepsakes dresses every campaign, and Campaign’s own puts each back', async ({ page }) => {
  // A desk that has already earned the Brightwatch edge (7 days played there).
  await page.addInitScript(() => {
    if (localStorage.getItem('looks-seeded')) return
    localStorage.setItem('looks-seeded', '1')
    localStorage.setItem('questender.progress', JSON.stringify({ version: 1, looks: [{ id: 'brightwatch-edge', date: '2026-03-01' }], lookChoice: {} }))
  })
  await openDesk(page)
  await startCampaign(page, 'The Lamp at Brightwatch')
  await startCampaign(page, 'The Ember Road')
  const desk = page.locator('.desk')
  await expect(desk).not.toHaveAttribute('data-edge')

  const customize = await openPanel(page, 'Keepsakes')
  const edges = customize.getByRole('radiogroup', { name: 'Page edge' })
  await expect(edges.getByRole('radio', { name: 'Campaign’s own' })).toHaveAttribute('aria-checked', 'true')
  await expect(customize.getByRole('radiogroup', { name: 'Dice' }).getByText('???').first()).toBeVisible()
  await edges.getByRole('radio', { name: 'Lamp-gold edge' }).click()
  await page.keyboard.press('Escape')

  // Both campaigns, not just Brightwatch, wear the edge: round the whole page and on the selected tab.
  await expect(desk).toHaveAttribute('data-edge', 'brightwatch-edge')
  // The frame is drawn in the edge's colour: all round the page, and along the top of its tab.
  const drawn = (sel: string, side: 'Left' | 'Bottom' | 'Top') => page.locator(sel).first().evaluate((e, k) => { const c = getComputedStyle(e); return `${c[`border${k}Style`]} ${c[`border${k}Color`]}` }, side)
  await expect.poll(() => drawn('.day', 'Left')).toBe('solid rgb(217, 164, 65)')
  await expect.poll(() => drawn('.day', 'Bottom')).toBe('solid rgb(217, 164, 65)')
  await expect.poll(() => drawn('.tab.selected', 'Top')).toBe('solid rgb(217, 164, 65)')
  await page.getByRole('tab', { name: /The Lamp at Brightwatch/ }).click()
  await expect(desk).toHaveAttribute('data-edge', 'brightwatch-edge')
  await page.reload()
  await expect(page.locator('.desk')).toHaveAttribute('data-edge', 'brightwatch-edge')

  await (await openPanel(page, 'Keepsakes')).getByRole('radiogroup', { name: 'Page edge' }).getByRole('radio', { name: 'Campaign’s own' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.desk')).not.toHaveAttribute('data-edge')
})

test('a page paper picked in Keepsakes repaints the day page', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('looks-seeded')) return
    localStorage.setItem('looks-seeded', '1')
    localStorage.setItem('questender.progress', JSON.stringify({ version: 1, looks: [{ id: 'desk-worn-map', date: '2026-03-01' }], lookChoice: {} }))
  })
  await openDesk(page)
  await startCampaign(page, 'The Ember Road')
  const day = page.locator('.day').first()
  const paint = () => day.evaluate((e) => getComputedStyle(e).backgroundColor + ' ' + getComputedStyle(e).backgroundImage)
  const plain = await paint()

  const papers = (await openPanel(page, 'Keepsakes')).getByRole('radiogroup', { name: 'Page paper' })
  await papers.getByRole('radio').nth(1).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.desk')).toHaveAttribute('data-paper', 'desk-worn-map')
  await expect.poll(paint).not.toBe(plain)

  await (await openPanel(page, 'Keepsakes')).getByRole('radiogroup', { name: 'Page paper' }).getByRole('radio', { name: 'Campaign’s own' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(paint).toBe(plain)
})
