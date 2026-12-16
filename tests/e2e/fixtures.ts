import { expect, test as base, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'

/** The pinned "today" for every game test (a Wednesday). Needs the VITE_E2E build the config makes. */
export const TODAY = '2026-03-18'

export const CAMPAIGNS = [
  { id: 'brightwatch', title: 'The Lamp at Brightwatch' },
  { id: 'emberroad', title: 'The Ember Road' },
  { id: 'halcyon', title: 'The Halcyon Debt' },
  { id: 'starwake', title: 'The Starwake' },
  { id: 'verdant', title: 'The Verdant Accord' },
] as const

/** Nothing leaves the machine: any off-site request gets an empty answer (fonts are self-hosted). */
const keepLocal = (context: BrowserContext) =>
  context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }))

/**
 * `test` with two guarantees on every spec: nothing leaves the machine (the
 * any off-site request gets an empty answer; fonts are self-hosted), and the page logs no console
 * errors, page errors or failed requests.
 */
export const test = base.extend<{ problems: string[]; dice3d: boolean }>({
  /**
   * Throw rolls as 3D dice (Settings, src/ui/dice3d.ts). Off unless a test opts
   * in with test.use({ dice3d: true }): the browsers here draw 3D in software,
   * and many at once slow every other test down.
   */
  dice3d: [false, { option: true }],
  problems: [
    async ({ context, page, dice3d }, use) => {
      const problems: string[] = []
      await keepLocal(context)
      await context.addInitScript((on) => {
        if (localStorage.getItem('questender.dice3d') === null) localStorage.setItem('questender.dice3d', on ? 'on' : 'off')
      }, dice3d)
      page.on('console', (m) => m.type() === 'error' && !m.location().url.includes('/definitely-not-a-page') && problems.push(`console: ${m.text()}`))
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
      // Aborted requests are just navigations interrupting a load.
      page.on('requestfailed', (r) => r.failure()?.errorText !== 'net::ERR_ABORTED' && problems.push(`requestfailed: ${r.url()}`))
      page.on('response', (r) => {
        // 404.html is expected to be served with a 404, only for the bogus path under test.
        if (r.status() >= 400 && !r.url().includes('/definitely-not-a-page')) problems.push(`http ${r.status()}: ${r.url()}`)
      })
      await use(problems)
      expect(problems, 'browser problems').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Open the game with "today" pinned. */
export async function openDesk(page: Page, today = TODAY) {
  await page.goto(`play/?today=${today}`)
  await expect(page.getByRole('button', { name: 'Bookshop' })).toBeVisible()
}

/** From the desk: the Bookshop, pick the campaign, begin (with the first hero if it offers a choice). */
export async function startCampaign(page: Page, title: string) {
  await page.getByRole('button', { name: 'Bookshop' }).click()
  await page.getByRole('button', { name: new RegExp(`^${title}`) }).click()
  const begin = page.getByRole('button', { name: 'Begin', exact: true })
  const choose = page.getByRole('button', { name: /^Choose / }).first()
  await expect(begin.or(choose)).toBeVisible()
  await (await begin.isVisible() ? begin : choose).click()
  await page.getByRole('button', { name: /^Yes, play as / }).click()
  await expect(page.getByRole('tab', { name: new RegExp(title) })).toBeVisible()
}

/** Play whatever is open on the selected page until it reports "Page complete": hero hand-off, steps, rolls, the fight. */
export async function finishPage(page: Page) {
  const done = page.locator('.page-end.done')
  for (let i = 0; i < 40 && !(await done.isVisible()); i++) {
    const yes = page.getByRole('button', { name: /^Yes, play as / })
    const accept = page.getByRole('button', { name: 'Accept result' })
    const resolve = page.getByRole('button', { name: 'Resolve round' })
    const fight = page.getByRole('button', { name: /^(Roll round \d+|Begin the fight)$/ })
    const step = page.locator('.step:not(.done) .option-btn:enabled').first()
    await expect(yes.or(accept).or(resolve).or(fight).or(step).or(done).first()).toBeVisible()
    for (const b of [yes, accept, resolve, fight, step]) {
      if (await b.first().isVisible()) {
        await b.first().click()
        break
      }
    }
  }
  await expect(done).toBeVisible()
}

/** From a finished page, turn to the next one and wait for it. */
export async function turnPage(page: Page) {
  await page.getByRole('button', { name: /^Turn to the next page|^Next day/ }).first().click()
  await expect(page.locator('article.day')).toHaveCount(1)
}

/** Every line of visible text plus every aria-label / title / alt value: what a player (or screen reader) could find on the page. */
export async function pageLines(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const attrs = [...document.querySelectorAll('[aria-label],[title],[alt]')].flatMap((e) => ['aria-label', 'title', 'alt'].map((a) => e.getAttribute(a) ?? ''))
    return [...document.body.innerText.split('\n'), ...attrs].map((l) => l.trim()).filter(Boolean)
  })
}

/** Open Keepsakes or Settings from the menu under the player's token, top right. */
export async function openPanel(page: Page, name: 'Keepsakes' | 'Settings') {
  await page.getByRole('button', { name: /^Your token: / }).click()
  await page.getByRole('menuitem', { name: new RegExp(`^${name}`) }).click()
  return page.getByRole('dialog', { name })
}

/** Open Settings, press Export all campaigns, and return the code shown in the dialog. */
export async function exportAllCode(page: Page): Promise<string> {
  await openPanel(page, 'Settings')
  await page.getByRole('button', { name: 'Export all campaigns' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export all campaigns' })
  const field = dialog.getByRole('textbox', { name: 'Save code' })
  await expect(field).toHaveValue(/^GQC2u?\./)
  const code = await field.inputValue()
  await dialog.getByRole('button', { name: 'Done' }).click()
  return code
}

/** Open the Import dialog from the title screen. */
export async function openImportDialog(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: /^or import a save/ }).click()
  return page.getByRole('dialog', { name: 'Import a save' })
}

/** Paste a code (or JSON text) into the Import dialog opened from the title screen. */
export async function importCode(page: Page, code: string) {
  const dialog = await openImportDialog(page)
  await dialog.getByRole('textbox', { name: 'Paste a save code' }).fill(code)
  await dialog.getByRole('button', { name: 'Open this code' }).click()
}

/**
 * Another device: a new browser context with nothing saved, kept off the
 * network like `test`, opened at the desk. `problems` collects its console and
 * page errors for the caller to check. The context is closed afterwards.
 */
export async function onFreshDesk(browser: Browser, baseURL: string | undefined, play: (page: Page, problems: string[]) => Promise<void>) {
  const fresh = await browser.newContext({ baseURL })
  try {
    await keepLocal(fresh)
    const page = await fresh.newPage()
    const problems: string[] = []
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    page.on('pageerror', (e) => problems.push(e.message))
    await openDesk(page)
    await play(page, problems)
  } finally {
    await fresh.close()
  }
}
