import type { Page, Route } from '@playwright/test'
import { expect, test } from './fixtures'
import { PACK_FORMAT } from '@questender/engine/packFormat'

// The campaign studio (create/, ADR 0007) against a stand-in studio API: the
// door for signed-out and uninvited people, then a creator who builds a week
// starting on a Wednesday, adds a fight and an achievement, and opens it in
// the play-test (the real game, in a frame that keeps nothing); sharing a
// draft with a tester, and what the tester sees; the JSON editor; the one
// campaigns table (filters, ticked rows and the toolbar, Monitoring).

const DRAFT = 'abcdefghijklmnopqrstuv'
const idToken = `x.${Buffer.from(JSON.stringify({ email: 'maker@example.test' })).toString('base64url')}.y`
const session = { accessToken: 'a', idToken, refreshToken: 'r', expiresAt: Date.now() + 3_600_000 }

async function signedIn(page: Page) {
  await page.addInitScript((s) => localStorage.setItem('gerdquest.auth', JSON.stringify(s)), session)
}

/** Starts a campaign from the campaigns table's New campaign button. */
async function startCampaign(page: Page, title: string) {
  await page.getByRole('button', { name: 'New campaign' }).click()
  await page.getByLabel('New campaign title').fill(title)
  await page.getByRole('button', { name: 'Start a campaign' }).click()
}

/** A studio API that keeps one draft in memory and finds no problems. */
async function studioApi(page: Page, o: { creator?: boolean; sharedPack?: Record<string, unknown> } = {}) {
  let pack: Record<string, unknown> = o.sharedPack ?? { title: 'Seven Doors' }
  let revision = o.sharedPack ? 1 : 0
  let status = 'draft'
  let testers: string[] = []
  let submitted: unknown = null
  const shared = !!o.sharedPack
  let puts = 0
  let held: Promise<void> | null = null
  const draft = () => ({ id: DRAFT, title: String(pack.title), status, revision, problems: 0, updated: '2026-03-18T00:00:00Z', ...(shared ? { shared: true } : { testers }) })
  const json = (route: Route, body: unknown, code = 200) => route.fulfill({ status: code, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('https://studio.e2e.invalid/**', async (route) => {
    const r = route.request()
    const path = new URL(r.url()).pathname
    if (o.creator === false && !shared) return json(route, { error: 'not_creator' }, 403)
    if (path === '/v1/drafts' && r.method() === 'GET') return json(route, { drafts: revision ? [draft()] : [], reviewer: false, creator: !shared })
    if (path === '/v1/drafts' && r.method() === 'POST') return json(route, { draft: draft(), pack, problemList: ['pages: Invalid input'] }, 201)
    if (path === `/v1/drafts/${DRAFT}` && r.method() === 'GET') return json(route, { draft: draft(), pack, problemList: [] })
    if (path === `/v1/drafts/${DRAFT}` && r.method() === 'PUT') {
      const body = r.postDataJSON() as { revision: number; pack: Record<string, unknown> }
      puts++
      // Saved elsewhere since the page loaded it.
      if (body.revision !== revision) return json(route, { error: 'revision_conflict' }, 409)
      pack = body.pack
      revision++
      // As the server does: a save takes a sent campaign back to a draft.
      status = 'draft'
      const reply = { draft: draft(), pack, problemList: [] }
      await held
      return json(route, reply)
    }
    if (path === `/v1/drafts/${DRAFT}/testers` && r.method() === 'PUT') {
      testers = (r.postDataJSON() as { testers: string[] }).testers
      return json(route, { testers })
    }
    if (path.startsWith('/v1/images/') && r.method() === 'PUT') return json(route, { key: `img/${path.split('/').pop()}.webp`, created: true }, 201)
    if (path === `/v1/drafts/${DRAFT}/submit`) {
      submitted = r.postDataJSON()
      status = 'submitted'
      return json(route, { draft: draft() })
    }
    return json(route, { error: 'not_found' }, 404)
  })
  return {
    saved: () => pack,
    testers: () => testers,
    submitted: () => submitted,
    puts: () => puts,
    /** Saves reach the server, but their replies wait until the returned function is called. */
    holdReplies: () => {
      let release = () => {}
      held = new Promise((done) => {
        release = done
      })
      return () => {
        held = null
        release()
      }
    },
    /** Another device saves the draft. */
    elsewhere: (p: Record<string, unknown>) => {
      pack = p
      revision++
    },
  }
}

/**
 * The Admin tab's other services (ADR 0012), answered in memory: studio people
 * (identity) and campaign totals (analytics). Returns what was asked of them.
 */
async function adminApis(page: Page, people: { sub: string; email: string; levels: string[]; enabled: boolean }[], stats: Record<string, unknown>[] = [], published: Record<string, unknown>[] = []) {
  const calls: string[] = []
  await page.route(/\/v1\/admin\//, async (route) => {
    const r = route.request()
    // The studio's own admin routes (creator requests) are the studio stand-in's.
    if (new URL(r.url()).hostname === 'studio.e2e.invalid') return route.fallback()
    const path = new URL(r.url()).pathname
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    calls.push(`${r.method()} ${path}`)
    if (path === '/v1/admin/campaigns') return json({ days: Number(new URL(r.url()).searchParams.get('days')), campaigns: stats })
    // Publishing and archiving (the commerce service).
    if (path === '/v1/admin/packs' && r.method() === 'GET') return json({ published })
    if (path === '/v1/admin/packs' && r.method() === 'POST') {
      const body = r.postDataJSON() as { pack: { id: string; title: string }; free: boolean }
      if (!body.pack.id) return json({ error: 'pack_problems', detail: 'Campaign pack is invalid:', problems: ['Campaign pack is invalid:', 'id: required'] }, 422)
      published.push({ campaignId: body.pack.id, title: body.pack.title, version: 'v1', free: body.free, updated: '2026-12-14T10:00:00Z', archived: null })
      return json({ campaignId: body.pack.id, version: 'v1', previous: null, archived: false })
    }
    if (path.endsWith('/archive')) {
      const id = decodeURIComponent(path.split('/')[4]!)
      const p = published.find((x) => x.campaignId === id)!
      p.archived = (r.postDataJSON() as { archived: boolean }).archived ? '2026-12-14T11:00:00Z' : null
      return json({ campaignId: id, archived: !!p.archived })
    }
    if (path === '/v1/admin/studio/people' && r.method() === 'GET') return json({ people })
    if (path === '/v1/admin/studio/people' && r.method() === 'PUT') {
      const body = r.postDataJSON() as { email: string; levels: string[] }
      const p = people.find((x) => x.email === body.email)
      if (!p) return json({ error: 'no_account', detail: 'no account has that email: they need to sign in to the game once first' }, 404)
      p.levels = body.levels
      return json(p)
    }
    if (r.method() === 'DELETE') {
      const p = people.find((x) => path.endsWith(x.sub))!
      p.levels = []
      people.splice(people.indexOf(p), 1)
      return route.fulfill({ status: 204 })
    }
    return json({ error: 'not_found' }, 404)
  })
  return calls
}

test('signed out, the studio asks for a sign-in and links the creator terms', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}create/`)
  await expect(page.getByRole('heading', { name: 'Campaign studio' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'creator terms' })).toHaveAttribute('href', '../terms.html#creators')
})

test('an account that was not invited is told so', async ({ page, baseURL, problems }) => {
  await signedIn(page)
  await studioApi(page, { creator: false })
  await page.goto(`${baseURL}create/`)
  await expect(page.getByText(/Creator access is invite-only, and maker@example\.test isn't on the list yet/)).toBeVisible()
  // The 403 itself is the answer under test.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('studio.e2e.invalid') && !p.includes('status of 403')))
})

test('a creator builds a week from a Wednesday, adds a fight and an achievement, and opens it in the real game', async ({ page, baseURL }) => {
  test.setTimeout(60_000)
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)

  await startCampaign(page, 'Seven Doors')
  await expect(page.getByRole('heading', { name: 'Seven Doors' })).toBeVisible()

  // Campaign: start on Wednesdays.
  await page.getByRole('radio', { name: 'Wednesday' }).check()
  await expect(page.getByText(/1 day, starting Wednesday/)).toBeVisible()

  // Days: seven of them, on their real weekdays; day 3 is a fight.
  await page.getByRole('button', { name: 'Days', exact: true }).click()
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Add a day at the end' }).click()
  const cal = page.getByRole('list', { name: 'Days of the campaign' })
  await expect(cal.locator('.st-cal-day')).toHaveText(['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'])
  await cal.getByRole('button').nth(2).click()
  await page.getByLabel('What the player does').selectOption('combat')
  await expect(page.getByRole('group', { name: 'The fight' })).toBeVisible()
  // Its foes come from a searchable list: the first shared foe to start, then one searched for.
  await expect(page.getByRole('button', { name: 'Remove Fog-mite' })).toBeVisible()
  const foes = page.getByRole('combobox', { name: 'Foes' })
  await foes.fill('brine')
  await foes.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove Brine Crab' })).toBeVisible()

  // Achievements: one for finishing.
  await page.getByRole('button', { name: 'Achievements', exact: true }).click()
  await page.getByRole('button', { name: 'Add an achievement' }).click()
  await expect(page.locator('.st-item summary', { hasText: 'New achievement' })).toContainText('Finish the campaign')

  // Saved as it goes.
  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })
  const saved = api.saved() as { firstDate: string; pages: { combat?: { enemies: string[] } }[]; achievements: unknown[]; packFormat: number }
  expect(new Date(`${saved.firstDate}T00:00:00Z`).getUTCDay()).toBe(3)
  expect(saved.pages).toHaveLength(7)
  expect(saved.pages[2]!.combat!.enemies).toEqual(['fogmite', 'brinecrab'])
  expect(saved.achievements).toHaveLength(1)
  expect(saved.packFormat).toBe(PACK_FORMAT)

  // Play-test: the real game in a frame, with the draft on its desk and every day open.
  // Check and send comes last: it's for when the campaign is done.
  await expect(page.getByRole('navigation', { name: 'Studio sections' }).getByRole('button').last()).toHaveText(/^Check and send/)
  await page.getByRole('button', { name: /Check and send/ }).click()
  await page.getByRole('button', { name: 'Play it from day 1' }).click()
  const pt = page.getByRole('region', { name: 'Play-test' })
  const game = page.frameLocator('iframe[title^="Play-test"]')
  await expect(game.getByRole('tab', { name: /Seven Doors/ })).toBeVisible({ timeout: 15_000 })
  const today = pt.getByLabel('Pretend today is')
  await expect(today.locator('option')).toHaveCount(7)
  await expect(today.locator('option').first()).toHaveText(/^Day 1, Wed,/)
  // Another day, and another screen size, without starting over.
  await today.selectOption({ index: 2 })
  await pt.getByRole('radio', { name: /Desktop/ }).check()
  await expect(game.getByRole('tab', { name: /Seven Doors/ })).toBeVisible()
  if (process.env.SHOT) await pt.screenshot({ path: process.env.SHOT })
  // The creator's own desk on this site is untouched: the frame keeps nothing.
  // (questender.dice3d is the test fixture's own setting, written before the page loads.)
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => (k.startsWith('questender.') && k !== 'questender.dice3d') || k.includes('studio-playtest')))).toEqual([])

  // Sending asks the creator to confirm they own it or have the rights to publish it: Esc or Cancel sends nothing.
  const send = page.getByRole('button', { name: 'Send for review' })
  const rights = page.getByRole('dialog', { name: 'Before you send it' })
  await send.click()
  await expect(rights).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(rights).toHaveCount(0)
  await send.click()
  const confirm = rights.getByRole('button', { name: 'Confirm and send' })
  await expect(confirm).toBeDisabled()
  await rights.getByRole('button', { name: 'Cancel' }).click()
  await expect(rights).toHaveCount(0)
  expect(api.submitted()).toBeNull()
  await send.click()
  await rights.getByRole('checkbox', { name: /^I have the rights to publish it\. .*even renamed, without consent\.$/ }).check()
  // Still disabled until the AI art question is answered.
  await expect(confirm).toBeDisabled()
  await expect(rights.getByText('Campaigns with AI-generated art may be published free, but won\'t be sold at this time.')).toBeVisible()
  await rights.getByRole('group', { name: 'AI-generated art' }).getByRole('radio', { name: /Some or all of its pictures were made with AI/ }).check()
  await confirm.click()
  await expect(page.getByText('Sent: waiting for an admin to review it.')).toBeVisible()
  expect(api.submitted()).toEqual({ rights: { confirmed: true, version: 2, aiArt: true } })
  // Going back saves nothing new, so it stays sent.
  const puts = api.puts()
  await page.getByRole('button', { name: 'Back to your campaigns' }).click()
  await expect(page.getByRole('table', { name: 'Campaigns' }).getByRole('row', { name: /Seven Doors/ })).toContainText('Needs review')
  expect(api.puts()).toBe(puts)
})

test('a creator makes an ability on its own page, gives it to a hero, and tags a roll for it from searchable lists', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Seven Doors')

  // Foes and goods have a page each.
  await page.getByRole('button', { name: 'Foes', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Foes', level: 2 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add an item' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Goods', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Add an item' })).toBeVisible()

  // Abilities: an always-on ability for lock rolls, tagged by picking one and typing a new one.
  await page.getByRole('button', { name: 'Abilities', exact: true }).click()
  await page.getByRole('button', { name: 'Add an ability' }).click()
  await page.getByText('New ability', { exact: true }).click() // open it
  await page.getByLabel('Name', { exact: true }).fill('Light fingers')
  const abilityTags = page.getByRole('combobox', { name: 'Tags' })
  await abilityTags.fill('lock')
  await page.getByRole('listbox', { name: 'Tags choices' }).getByRole('option', { name: 'lockpick' }).click()
  await expect(page.getByRole('button', { name: 'Remove lockpick' })).toBeVisible()
  await abilityTags.fill('omens')
  await abilityTags.press('Enter') // a new tag
  await expect(page.getByRole('button', { name: 'Remove omens' })).toBeVisible()
  await abilityTags.press('Backspace') // empty box: takes the last chip off
  await expect(page.getByRole('button', { name: 'Remove omens' })).toHaveCount(0)
  await abilityTags.pressSequentially('stealth,')
  await expect(page.getByRole('button', { name: 'Remove stealth' })).toBeVisible()

  // Characters: the hero picks it from a searchable list.
  await page.getByRole('button', { name: 'Characters', exact: true }).click()
  // Every shared hero starts offered; one is taken off, then searched for and put back.
  const offered = page.getByRole('combobox', { name: 'Heroes a player can start with' })
  await page.getByRole('button', { name: 'Remove Wren Ashvale' }).click()
  await expect(page.getByRole('button', { name: 'Remove Wren Ashvale' })).toHaveCount(0)
  await offered.fill('isolde')
  await expect(page.getByRole('listbox', { name: 'Heroes a player can start with choices' }).getByRole('option', { name: /Isolde Brack/ })).toHaveAttribute('aria-selected', 'true')
  await offered.fill('wren')
  await offered.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove Wren Ashvale' })).toBeVisible()
  await offered.press('Escape')
  await page.getByRole('button', { name: 'Add a hero' }).click()
  await page.locator('.st-item summary').first().click() // open it
  const heroAbilities = page.getByRole('combobox', { name: 'Abilities' })
  await heroAbilities.fill('light')
  await expect(page.getByRole('listbox', { name: 'Abilities choices' }).getByRole('option')).toHaveCount(1)
  await heroAbilities.press('ArrowDown')
  await heroAbilities.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove Light fingers' })).toBeVisible()
  await heroAbilities.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)

  // Days: day 1's choice becomes a roll; the ability's tags come first in the list.
  await page.getByRole('button', { name: 'Days', exact: true }).click()
  await page.getByLabel('Roll a skill check').check()
  await expect(page.getByText(/This campaign's abilities look for: lockpick, stealth/)).toBeVisible()
  const rollTags = page.getByRole('combobox', { name: 'Roll tags (optional)' })
  await rollTags.click()
  const rollList = page.getByRole('listbox', { name: 'Roll tags (optional) choices' })
  await expect(rollList.getByRole('option').first()).toContainText('lockpick')
  await expect(rollList.getByRole('option').first()).toContainText('an ability looks for it')
  await rollList.getByRole('option', { name: /^lockpick/ }).click()
  await expect(rollList.getByRole('option', { name: /^lockpick/ })).toHaveAttribute('aria-selected', 'true')

  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })
  const saved = api.saved() as { pages: { steps: { options: { check?: { tags?: string[] } }[] }[] }[]; content: { abilities: { id: string; tags: string[] }[]; heroes: { abilities: string[] }[] } }
  expect(saved.content.abilities[0]!.tags).toEqual(['lockpick', 'stealth'])
  expect(saved.content.heroes[0]!.abilities).toEqual([saved.content.abilities[0]!.id])
  expect(saved.pages[0]!.steps[0]!.options[0]!.check!.tags).toEqual(['lockpick'])
})

test('a creator shares a draft with a tester by email, and can take it back', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Seven Doors')

  await page.getByRole('button', { name: 'Testers', exact: true }).click()
  await expect(page.getByText('Not shared with anyone yet.')).toBeVisible()
  await page.getByLabel("Tester's email address").fill('Friend@Example.test')
  await page.getByRole('button', { name: 'Share with them' }).click()
  await expect(page.getByRole('list', { name: 'Testers' })).toContainText('friend@example.test')
  expect(api.testers()).toEqual(['friend@example.test'])

  await page.getByRole('button', { name: 'Stop sharing with friend@example.test' }).click()
  await expect(page.getByText('Not shared with anyone yet.')).toBeVisible()
  expect(api.testers()).toEqual([])
})

test('a tester who is not a creator finds the shared draft, reads it and opens the play-test', async ({ page, baseURL }) => {
  await signedIn(page)
  await studioApi(page, { creator: false, sharedPack: { title: 'Their Campaign', firstDate: '2026-03-16', pages: [{ title: 'Morning', text: 'A quiet start.', steps: [] }] } })
  await page.goto(`${baseURL}create/`)
  const table = page.getByRole('table', { name: 'Campaigns' })
  await expect(table.getByRole('row', { name: /Their Campaign/ })).toContainText('Shared with you')
  // Not a creator: nothing to start.
  await expect(page.getByRole('button', { name: 'New campaign' })).toHaveCount(0)
  await table.getByRole('button', { name: 'Their Campaign' }).click()
  await expect(page.getByRole('heading', { name: 'Their Campaign' })).toBeVisible()
  await expect(page.getByText('Reading: changes here are not saved')).toBeVisible()
  // Only its creator manages who has it.
  await expect(page.getByRole('button', { name: 'Testers', exact: true })).toHaveCount(0)
  // The JSON is there to read, not to apply.
  await page.getByRole('button', { name: 'Campaign JSON', exact: true }).click()
  await expect(page.locator('.cm-editor')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Replace with this JSON' })).toHaveCount(0)
})

test('a creator edits the campaign JSON in the editor, with the phone toolbar, and applies it', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Seven Doors')
  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })

  await page.getByRole('button', { name: 'Campaign JSON', exact: true }).click()
  const editor = page.getByRole('textbox', { name: 'Campaign JSON' })
  await expect(editor).toContainText('"title": "Seven Doors"')
  await expect(page.getByText(/Valid JSON/)).toBeVisible()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-json.png') })

  // Break it with the toolbar's comma: the status says so and points at the error.
  await editor.click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.getByRole('button', { name: 'Insert a comma' }).click()
  await expect(page.getByText(/Not valid JSON yet/)).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByText(/Valid JSON/)).toBeVisible()

  // Rename it in the JSON, apply, and it saves.
  await page.getByRole('button', { name: /^Find/ }).click()
  await page.getByRole('textbox', { name: 'Find' }).fill('Seven Doors')
  await page.getByRole('textbox', { name: 'Replace' }).fill('Eight Doors')
  await page.getByRole('button', { name: 'replace all' }).click()
  await page.keyboard.press('Escape')
  await expect(editor).toContainText('"title": "Eight Doors"')
  await page.getByLabel('Yes, replace everything in this draft').check()
  await page.getByRole('button', { name: 'Replace with this JSON' }).click()
  await expect(page.getByRole('status').filter({ hasText: /Applied: "Eight Doors"/ })).toBeVisible()
  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })
  expect(api.saved().title).toBe('Eight Doors')
})

test('a creator moves between months, and frames a day\'s picture for the game\'s scene', async ({ page, baseURL }) => {
  test.setTimeout(60_000)
  // A new campaign is dated to next year, so the month it runs into depends on today.
  await page.clock.setFixedTime(new Date(2026, 11, 15, 12, 0, 0))
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Seven Doors')
  await page.getByRole('radio', { name: 'Wednesday' }).check()
  await page.getByRole('button', { name: 'Days', exact: true }).click()

  // One month: no tabs. Into February: a tab for each, and the new day's month is shown.
  await expect(page.getByRole('tablist', { name: 'Months' })).toHaveCount(0)
  const add = page.getByRole('button', { name: 'Add a day at the end' })
  for (let i = 0; i < 26; i++) await add.click()
  const months = page.getByRole('tablist', { name: 'Months' })
  await expect(months.getByRole('tab')).toHaveText([/^January/, /^February/])
  await expect(months.getByRole('tab', { name: /February/ })).toHaveAttribute('aria-selected', 'true')
  await months.getByRole('tab', { name: /January/ }).click()
  await expect(page.getByRole('heading', { name: /^Day 1/ })).toBeVisible()
  await expect(page.getByRole('tabpanel').locator('.st-cal-blank')).toHaveCount(2) // January 6, 2027 is a Wednesday

  // A picture four times as wide as tall starts in the wide (16:9) frame, which shows under half of it; show more of the right.
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 800
    c.height = 200
    const g = c.getContext('2d')!
    g.fillStyle = '#336'
    g.fillRect(0, 0, 400, 200)
    g.fillStyle = '#c93'
    g.fillRect(400, 0, 400, 200)
    return c.toDataURL('image/png').split(',')[1]!
  })
  await page.getByLabel('Upload a picture').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  const framing = page.getByRole('group', { name: 'Framing' })
  await expect(framing.getByRole('radio', { name: /^Wide \(16:9\)/ })).toBeChecked()
  await expect(framing.getByText(/wider than that/)).toBeVisible()
  await expect(framing.getByLabel(/Top to bottom/)).toHaveCount(0)
  await framing.getByRole('button', { name: /Show more of the right/ }).click()
  await expect(framing.getByLabel('Left to right (60%)')).toBeVisible()
  await expect(page.locator('.st-preview img')).toHaveCSS('object-position', '60% 50%')
  await page.getByLabel('Describe the picture').fill('Two coloured halves')
  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })
  const saved = api.saved() as { packFormat: number; pages: { image?: { frame?: string; focus?: unknown } }[] }
  expect(saved.pages[0]).toMatchObject({ image: { frame: 'wide', focus: { x: 60, y: 50 } } })
  // A tall frame: the preview takes its shape.
  await framing.getByRole('radio', { name: /^Tall \(3:4\)/ }).check()
  const box = (await page.locator('.st-preview').first().boundingBox())!
  expect(box.width / box.height).toBeCloseTo(0.75, 1)
  expect(saved.packFormat).toBe(PACK_FORMAT)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true })
})

test('a creator adds a friend, puts them in a day\'s scene, and marks a foe as a boss', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Small Company')

  await page.getByRole('button', { name: 'Characters', exact: true }).click()
  await page.getByRole('button', { name: 'Add a friend' }).click()
  await page.getByText('Needs a picture').click()
  await page.getByLabel('Name', { exact: true }).fill('Moth')
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  await page.getByLabel('Upload a picture').setInputFiles({ name: 'moth.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(page.getByLabel('Describe the picture')).toHaveValue('Moth')
  await page.getByText('If the hero rides them').click()
  await page.getByLabel('Seat, down (%)').fill('30')

  await page.getByRole('button', { name: 'Foes', exact: true }).click()
  await page.getByRole('button', { name: 'Add a foe' }).click()
  await page.locator('summary', { hasText: 'New foe' }).click()
  await page.getByRole('checkbox', { name: /A boss/ }).check()

  await page.getByRole('button', { name: 'Days', exact: true }).click()
  await page.getByRole('combobox', { name: 'Friends in the scene' }).click()
  await page.locator('[role=option]', { hasText: 'Moth' }).click()
  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })
  const saved = api.saved() as { pages: { friends?: string[] }[]; content: { friends: { id: string; name: string; image?: { alt: string } }[]; enemies: { boss?: boolean }[] } }
  expect(saved.content.friends).toMatchObject([{ name: 'Moth', image: { alt: 'Moth' } }])
  expect(saved.content.enemies[0]!.boss).toBe(true)
  expect(saved.pages[0]!.friends).toEqual([saved.content.friends[0]!.id])

  // Riding the friend takes them out of the friends standing in the scene.
  await page.getByLabel('The hero rides').selectOption({ label: 'Moth' })
  await expect.poll(() => (api.saved() as { pages: { mount?: string }[] }).pages[0]!.mount, { timeout: 10_000 }).toBe(saved.content.friends[0]!.id)
  const ridden = api.saved() as { pages: { friends?: string[] }[]; content: { friends: { seat?: unknown }[] } }
  expect(ridden.pages[0]!.friends).toBeUndefined()
  expect(ridden.content.friends[0]!.seat).toEqual({ x: 50, y: 30 })
})

test('a creator gives a day weather, and sees it on the picture', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Small Company')
  await page.getByRole('button', { name: 'Days', exact: true }).click()
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  await page.getByLabel('Upload a picture').setInputFiles({ name: 'lawn.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  for (const [label, value] of [['Rain', 'rain'], ['Snow', 'snow'], ['Drifting pollen', 'pollen'], ['Glints of light', 'glints'], ['Smoke or mist', 'smoke']] as const) {
    await page.getByLabel('Weather').selectOption({ label })
    await page.locator('.st-preview').scrollIntoViewIfNeeded()
    await expect(page.locator(`.st-preview .weather-${value}`)).toBeVisible()
  }
  await expect.poll(() => (api.saved() as { pages?: { weather?: string }[] } | undefined)?.pages?.[0]?.weather, { timeout: 10_000 }).toBe('smoke')
  await page.getByLabel('Weather').selectOption({ label: 'None' })
  await expect(page.locator('.weather')).toHaveCount(0)
})

test('a creator gives a day another picture for a different ending', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Small Company')
  await page.getByRole('button', { name: 'Days', exact: true }).click()
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const file = { name: 'lawn.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }
  await page.getByLabel('Upload a picture').setInputFiles(file)
  // A new campaign has nothing to tell players apart by until it has a fight or a story flag.
  await expect(page.getByLabel('Add another picture')).toHaveCount(0)
  await page.getByLabel('What the player does').selectOption({ label: 'Combat' })
  await page.getByLabel('Add another picture').setInputFiles(file)
  await page.getByLabel('Describe this picture').fill('The garden, gone wild')
  // Losing the fight is as much a choice as winning it.
  await expect(page.getByLabel('Show it when').locator('option', { hasText: 'Lose the fight on' })).toHaveCount(1)
  await page.getByLabel("Only when that didn't happen").check()
  type Saved = { pages?: { imageIf?: { if: string; alt: string }[] }[] } | undefined
  await expect.poll(() => (api.saved() as Saved)?.pages?.[0]?.imageIf?.[0], { timeout: 10_000 }).toMatchObject({ if: expect.stringMatching(/^!./), alt: 'The garden, gone wild' })
  await page.getByRole('button', { name: 'Remove this picture' }).click()
  await expect.poll(() => (api.saved() as Saved)?.pages?.[0]?.imageIf, { timeout: 10_000 }).toBeUndefined()
})

test('an admin sorts the campaigns table by any column, both ways', async ({ page, baseURL }) => {
  await signedIn(page)
  const d = (id: string, title: string, ownerEmail: string, problems: number, updated: string) =>
    ({ id: id.padEnd(22, 'x'), title, status: 'draft', revision: 1, problems, updated, mine: false, ownerEmail, testers: [] })
  const drafts = [
    d('a', 'Beta Road', 'zed@example.test', 2, '2026-12-01T10:00:00Z'),
    d('b', 'Alpha Keep', 'amy@example.test', 0, '2026-12-03T10:00:00Z'),
    d('c', 'Gamma Isle', 'max@example.test', 5, '2026-12-02T10:00:00Z'),
  ]
  await page.route('https://studio.e2e.invalid/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ drafts, reviewer: true, liveEditor: true, creator: true }) }),
  )
  await adminApis(page, [])
  await page.goto(`${baseURL}create/`)
  const table = page.getByRole('table', { name: 'Campaigns' })
  const titles = () => table.locator('tbody tr td:nth-child(2)').allTextContents()
  // Newest first to start with.
  await expect.poll(titles).toEqual(['Alpha Keep', 'Gamma Isle', 'Beta Road'])
  await table.getByRole('button', { name: 'Owner' }).click()
  await expect.poll(titles).toEqual(['Alpha Keep', 'Gamma Isle', 'Beta Road'])
  await expect(table.getByRole('columnheader', { name: /Owner/ })).toHaveAttribute('aria-sort', 'ascending')
  await table.getByRole('button', { name: /Owner/ }).click()
  await expect.poll(titles).toEqual(['Beta Road', 'Gamma Isle', 'Alpha Keep'])
  await expect(table.getByRole('columnheader', { name: /Owner/ })).toHaveAttribute('aria-sort', 'descending')
  await table.getByRole('button', { name: 'To fix' }).click()
  await expect.poll(titles).toEqual(['Alpha Keep', 'Beta Road', 'Gamma Isle'])
  await table.getByRole('button', { name: 'Title' }).click()
  await expect.poll(titles).toEqual(['Alpha Keep', 'Beta Road', 'Gamma Isle'])
  await table.getByRole('button', { name: /Title/ }).click()
  await expect.poll(titles).toEqual(['Gamma Isle', 'Beta Road', 'Alpha Keep'])
  await expect(table).toContainText('zed@example.test')
})

test('an admin sees who made what, changes access, and reads each campaign\'s numbers', async ({ page, baseURL, problems }) => {
  await signedIn(page)
  const d = (id: string, title: string, owner: string, ownerEmail: string, status: string, campaignId?: string) =>
    ({ id: id.padEnd(22, 'x'), title, status, revision: 3, problems: 0, updated: '2026-12-10T10:00:00Z', mine: false, owner, ownerEmail, testers: [], ...(campaignId ? { campaignId } : {}) })
  const drafts = [d('a', 'Sunken Bells', 's-amy', 'amy@example.test', 'approved', 'sunken-bells'), d('b', 'Glass Orchard', 's-amy', 'amy@example.test', 'draft'), d('c', 'Old Mill', 's-gone', 'gone@example.test', 'draft')]
  await page.route('https://studio.e2e.invalid/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ drafts, reviewer: true, liveEditor: true, creator: true }) }),
  )
  const people = [
    { sub: 's-me', email: 'maker@example.test', levels: ['owners'], enabled: true },
    { sub: 's-amy', email: 'amy@example.test', levels: ['creators'], enabled: true },
  ]
  const calls = await adminApis(page, people, [{ campaign: 'sunken-bells', started: 12, finished: 3, pages: 340, ratings: 4, stars: 4.5 }])
  await page.goto(`${baseURL}create/`)

  // The campaigns page: each campaign's numbers under Monitoring.
  await page.getByRole('tab', { name: 'Monitoring' }).click()
  await expect(page.getByRole('table', { name: 'Campaigns' }).getByRole('row', { name: /Sunken Bells/ })).toContainText('4.5 ★ (4)')
  await page.getByRole('tab', { name: 'Admin' }).click()

  // Everyone with access, and anyone who made campaigns here (gone@ has none now).
  const table = page.getByRole('table', { name: 'Studio people' })
  await expect.poll(() => table.locator('tbody tr td:first-child').allTextContents()).toEqual(['amy@example.test', 'gone@example.test', 'maker@example.test'])
  await expect(table.getByRole('row', { name: /gone@example\.test/ })).toContainText('No access')
  await table.getByRole('button', { name: 'Campaigns' }).click()
  await table.getByRole('button', { name: /Campaigns/ }).click()
  await expect(table.locator('tbody tr').first()).toContainText('amy@example.test')

  // A person's details: their campaigns, with the numbers, and their access.
  await table.getByRole('button', { name: 'amy@example.test: details' }).click()
  const theirs = page.getByRole('table', { name: "amy@example.test's campaigns" })
  await expect(theirs.getByRole('row', { name: /Sunken Bells/ })).toContainText('4.5 ★ (4)')
  await expect(theirs.getByRole('row', { name: /Sunken Bells/ })).toContainText('340')
  // The box follows the server: it ticks once the change is saved.
  await page.getByRole('checkbox', { name: 'Live editor' }).click()
  await expect(page.getByText("amy@example.test's access is updated.")).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Live editor' })).toBeChecked()
  expect(people[1]!.levels).toEqual(['creators', 'editors'])

  // Your own Admin level can't be removed from here.
  await table.getByRole('button', { name: 'maker@example.test: details' }).click()
  await expect(page.getByRole('checkbox', { name: 'Admin' })).toBeDisabled()

  // Removing someone takes a second, deliberate click.
  await table.getByRole('button', { name: 'amy@example.test: details' }).click()
  await page.getByRole('button', { name: 'Remove from the studio' }).click()
  await page.getByRole('button', { name: 'Yes, remove' }).click()
  await expect(page.getByText('amy@example.test no longer has studio access.')).toBeVisible()
  expect(calls).toContain('DELETE /v1/admin/studio/people/s-amy')

  // Adding someone who never signed in says why it can't.
  await page.getByLabel(/Add a person/).fill('new@example.test')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('sign in to the game once first')
  // That 404 is the answer under test.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('404')))
})

/** A studio API for admins over these drafts, which moves them through review and publishing as asked. */
async function adminStudio(page: Page, drafts: Record<string, unknown>[]) {
  const calls: string[] = []
  await page.route('https://studio.e2e.invalid/**', (route) => {
    const r = route.request()
    const path = new URL(r.url()).pathname
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (path === '/v1/drafts') return json({ drafts, reviewer: true, liveEditor: true, creator: true })
    const [, , , id, verb] = path.split('/')
    const d = drafts.find((x) => x.id === id)
    if (!d) return json({ error: 'not_found' }, 404)
    calls.push(`${r.method()} ${verb ?? 'draft'} ${d.title}`)
    if (!verb) return json({ draft: d, pack: { id: d.campaignId ?? 'sunken-bells', title: d.title }, problemList: [] })
    const body = (r.postDataJSON() ?? {}) as { note?: string; campaignId?: string; free?: boolean; down?: boolean }
    if (verb === 'review') d.status = 'in_review'
    if (verb === 'approve') d.status = 'approved'
    if (verb === 'return') Object.assign(d, { status: 'needs_fixes', note: body.note })
    if (verb === 'published') Object.assign(d, { status: 'published', published: { campaignId: body.campaignId, at: '2026-12-14T10:00:00Z', free: body.free } })
    if (verb === 'taken-down') d.status = body.down ? 'taken_down' : 'published'
    return verb === 'published' ? json({ draft: d }) : route.fulfill({ status: 204 })
  })
  return calls
}

const sent = (id: string, title: string, extra: object = {}) => ({ id: id.padEnd(22, 'x'), title, status: 'submitted', revision: 2, problems: 0, updated: '2026-12-10T10:00:00Z', mine: false, owner: 's-amy', ownerEmail: 'amy@example.test', testers: [], ...extra })

test('an admin ticks two sent campaigns and approves both, and sends one back as needs fixes with a note', async ({ page, baseURL }) => {
  await signedIn(page)
  const calls = await adminStudio(page, [sent('a', 'Sunken Bells'), sent('b', 'Glass Orchard'), sent('c', 'Old Mill', { status: 'draft' })])
  await adminApis(page, [])
  await page.goto(`${baseURL}create/`)
  const table = page.getByRole('table', { name: 'Campaigns' })
  const toolbar = page.getByRole('toolbar', { name: 'With the campaigns ticked' })

  // Only the ones that need review.
  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: /Needs review/ }).click()
  await expect(table.locator('tbody tr')).toHaveCount(2)
  await expect(toolbar.getByRole('button', { name: 'Approve' })).toBeDisabled()
  await table.getByRole('checkbox', { name: 'Select every campaign shown' }).check()
  await expect(toolbar).toContainText('2 selected')
  await toolbar.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('2 campaigns ready to publish.')).toBeVisible()
  expect(calls).toEqual(['POST approve Sunken Bells', 'POST approve Glass Orchard'])

  // Every status again: both are ready to publish now.
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(table.getByRole('row', { name: /Sunken Bells/ })).toContainText('Ready to publish')
  await expect(table.getByRole('row', { name: /Glass Orchard/ })).toContainText('Ready to publish')

  // A draft can't be approved: the button says why.
  await table.getByRole('checkbox', { name: 'Select Old Mill' }).check()
  await expect(toolbar.getByRole('button', { name: 'Approve' })).toHaveAttribute('title', '"Old Mill" is draft, not in review')
  await table.getByRole('checkbox', { name: 'Select Old Mill' }).uncheck()

  await table.getByRole('checkbox', { name: 'Select Glass Orchard' }).check()
  await toolbar.getByRole('button', { name: 'Needs fixes…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Needs fixes' })
  await expect(dialog.getByRole('button', { name: 'Send back' })).toBeDisabled()
  await dialog.getByLabel('Note for the creator').fill('Day 3 needs a picture.')
  await dialog.getByRole('button', { name: 'Send back' }).click()
  await expect(table.getByRole('row', { name: /Glass Orchard/ })).toContainText('Needs fixes')
  await expect(table.getByRole('row', { name: /Glass Orchard/ }).getByLabel('Review note: Day 3 needs a picture.')).toBeVisible()
})

test('an admin opening a sent campaign puts it in review', async ({ page, baseURL }) => {
  await signedIn(page)
  const calls = await adminStudio(page, [sent('a', 'Sunken Bells')])
  await adminApis(page, [])
  await page.goto(`${baseURL}create/`)
  await page.getByRole('table', { name: 'Campaigns' }).getByRole('button', { name: 'Sunken Bells' }).click()
  await expect(page.getByText('Reading: changes here are not saved')).toBeVisible()
  await expect.poll(() => calls).toContain('POST review Sunken Bells')
  await page.getByRole('button', { name: 'Back to your campaigns' }).click()
  await expect(page.getByRole('table', { name: 'Campaigns' }).getByRole('row', { name: /Sunken Bells/ })).toContainText('In review')
})

test('an admin publishes a ready campaign on this page\'s own stage, then takes it down and restores it', async ({ page, baseURL }) => {
  await signedIn(page)
  const calls = await adminStudio(page, [sent('p', 'Sunken Bells', { status: 'approved', campaignId: 'sunken-bells', rights: { version: 2, at: '', aiArt: true } })])
  const commerce = await adminApis(page, [], [], [])
  await page.goto(`${baseURL}create/`)
  const table = page.getByRole('table', { name: 'Campaigns' })
  const toolbar = page.getByRole('toolbar', { name: 'With the campaigns ticked' })
  const row = table.getByRole('row', { name: /Sunken Bells/ })

  await table.getByRole('checkbox', { name: 'Select Sunken Bells' }).check()
  // AI art: free only, so "for sale" is held back and says why.
  await expect(toolbar.getByRole('button', { name: 'Publish for sale…' })).toBeDisabled()
  await expect(toolbar.getByRole('button', { name: 'Publish for sale…' })).toHaveAttribute('title', '"Sunken Bells" may only be published free')
  await toolbar.getByRole('button', { name: 'Publish free…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Publish free on prod' })
  // The other stage stays the admin tool's.
  await dialog.getByText('Publish on dev too').click()
  await expect(dialog).toContainText(`studio:publish -- ${'p'.padEnd(22, 'x')} --free --stage prod --to dev`)
  await dialog.getByRole('button', { name: 'Publish free on prod' }).click()
  await expect(page.getByText('Published 1 campaign on prod, free for everyone.')).toBeVisible()
  expect(commerce).toContain('POST /v1/admin/packs')
  expect(calls).toContain('POST published Sunken Bells')
  await expect(row).toContainText('Published')
  await expect(row).toContainText('Free')

  // Taking down asks first; Restore offers it again.
  await table.getByRole('checkbox', { name: 'Select Sunken Bells' }).check()
  await toolbar.getByRole('button', { name: 'Take down…' }).click()
  await page.getByRole('dialog', { name: 'Take down' }).getByRole('button', { name: 'Take down' }).click()
  await expect(page.getByText(/Took down 1 campaign/)).toBeVisible()
  await expect(row).toContainText('Taken down')
  expect(commerce).toContain('POST /v1/admin/packs/sunken-bells/archive')
  await table.getByRole('checkbox', { name: 'Select Sunken Bells' }).check()
  await toolbar.getByRole('button', { name: 'Restore' }).click()
  await expect(row).toContainText('Published')
})

test('a creator sees how their own published campaign plays, under Monitoring', async ({ page, baseURL }) => {
  await signedIn(page)
  const mine = { id: DRAFT, title: 'Seven Doors', status: 'published', revision: 3, problems: 0, updated: '2026-12-10T10:00:00Z', testers: [], published: { campaignId: 'seven-doors', at: '2026-12-01T10:00:00Z', free: true } }
  await page.route('https://studio.e2e.invalid/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ drafts: [mine], reviewer: false, creator: true }) }))
  const asked: string[] = []
  await page.route(/\/v1\/creator\/campaigns/, (route) => {
    asked.push(new URL(route.request().url()).search)
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ days: 30, campaigns: [{ campaign: 'seven-doors', started: 10, finished: 4, pages: 120, ratings: 3, stars: 4.7, daily: [...Array(28).fill(1), 20, 30] }] }) })
  })
  await page.goto(`${baseURL}create/?view=monitoring`)
  const row = page.getByRole('table', { name: 'Campaigns' }).getByRole('row', { name: /Seven Doors/ })
  await expect(row).toContainText('40%')
  await expect(row).toContainText('4.7 ★ (3)')
  await expect(row).toContainText('▲')
  // The period is the creator's to choose.
  await page.getByLabel('Over the last').selectOption('90')
  await expect.poll(() => asked).toContain('?days=90')
  // A column can be hidden, and stays hidden.
  await page.getByText('Columns', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Pages per run' }).uncheck()
  await expect(page.getByRole('columnheader', { name: /Pages per run/ })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Monitoring' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('columnheader', { name: /Pages played/ })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: /Pages per run/ })).toHaveCount(0)
})

// Drafts across devices: what one device saves, another picks up; edits never
// stay stuck in one browser.
const seen = (page: Page, state: 'visible' | 'hidden') =>
  page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)

/** Expected failures (a clash, a save cut off) aren't browser problems. */
const expectedDraftFailures = (problems: string[]) => {
  const expected = (x: string) => x.includes(`studio.e2e.invalid/v1/drafts/${DRAFT}`) || /^console: Failed to load resource: (the server responded with a status of 409|net::ERR_FAILED)/.test(x)
  const rest = problems.filter((x) => !expected(x))
  problems.splice(0, problems.length, ...rest)
}

async function openStarted(page: Page, baseURL: string | undefined) {
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Seven Doors')
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Seven Doors')
}

test('putting the page away saves at once, and coming back shows what another device saved', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await openStarted(page, baseURL)
  await page.getByLabel('Title', { exact: true }).fill('Seven Doors Ajar')
  await seen(page, 'hidden')
  // Well inside the usual pause before saving.
  await expect.poll(() => api.saved().title, { timeout: 800 }).toBe('Seven Doors Ajar')

  api.elsewhere({ ...api.saved(), title: 'Seven Doors, Renamed Elsewhere' })
  await seen(page, 'visible')
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Seven Doors, Renamed Elsewhere')
})

test('coming back before the save has finished still shows what another device saved', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await openStarted(page, baseURL)
  const release = api.holdReplies()
  await page.getByLabel('Title', { exact: true }).fill('Seven Doors Ajar')
  await seen(page, 'hidden')
  await expect.poll(() => api.saved().title).toBe('Seven Doors Ajar')
  api.elsewhere({ ...api.saved(), title: 'Seven Doors, Renamed Elsewhere' })
  await seen(page, 'visible')
  release()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Seven Doors, Renamed Elsewhere')
})

test('typing on after coming back is kept, not replaced by the check for newer saves', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await openStarted(page, baseURL)
  const release = api.holdReplies()
  await page.getByLabel('Title', { exact: true }).fill('Seven Doors Ajar')
  await seen(page, 'hidden')
  await expect.poll(() => api.saved().title).toBe('Seven Doors Ajar')
  await seen(page, 'visible')
  await page.getByLabel('Title', { exact: true }).fill('Seven Doors Wide Open')
  release()
  await expect.poll(() => api.saved().title).toBe('Seven Doors Wide Open')
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Seven Doors Wide Open')
  await expect(page.getByText('All changes saved')).toBeVisible()
})

test('a draft saved on another device in the meantime asks which version to keep', async ({ page, baseURL, problems }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await openStarted(page, baseURL)
  api.elsewhere({ ...api.saved(), title: 'From the Phone' })
  await page.getByLabel('Title', { exact: true }).fill('From the Laptop')
  const alert = page.getByRole('alert').filter({ hasText: 'saved on another device' })
  await expect(alert).toBeVisible()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('From the Phone')
  await alert.getByRole('button', { name: "Use this device's changes" }).click()
  await expect.poll(() => api.saved().title).toBe('From the Laptop')
  await expect(alert).toHaveCount(0)
  await expect(page.getByText('All changes saved')).toBeVisible()
  expectedDraftFailures(problems)
})

test('edits that never reached the server are sent when the draft opens again', async ({ page, baseURL, problems }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await openStarted(page, baseURL)
  await page.getByLabel('Title', { exact: true }).fill('Seven Doors Ajar')
  await expect.poll(() => api.saved().title).toBe('Seven Doors Ajar')
  await page.getByLabel('Title', { exact: true }).fill('Typed Before the Train Tunnel')
  // Gone before the save went out (as a phone put away mid-pause can be).
  await page.route('https://studio.e2e.invalid/v1/drafts/*', (route) => (route.request().method() === 'PUT' ? route.abort() : route.fallback()))
  await page.waitForTimeout(2000)
  expect(api.saved().title).toBe('Seven Doors Ajar')
  await page.unroute('https://studio.e2e.invalid/v1/drafts/*')
  await page.reload()
  await page.getByRole('button', { name: 'Seven Doors Ajar' }).click()
  await expect.poll(() => api.saved().title).toBe('Typed Before the Train Tunnel')
  await expect(page.getByRole('alert').filter({ hasText: 'another device' })).toHaveCount(0)
  expectedDraftFailures(problems)
})

test('the list of drafts catches up when the page comes back', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await expect(page.getByRole('button', { name: 'New campaign' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Started on the Phone' })).toHaveCount(0)
  api.elsewhere({ title: 'Started on the Phone' })
  await seen(page, 'visible')
  await expect(page.getByRole('button', { name: 'Started on the Phone' })).toBeVisible()
})

test('an admin approves one creator request and dismisses another, under Incoming requests', async ({ page, baseURL }) => {
  await signedIn(page)
  const requests = [
    { sub: 's-ivy', email: 'ivy@example.test', message: 'Ghost stories,\none a night.', at: '2026-12-14T09:00:00Z' },
    { sub: 's-rex', email: 'rex@example.test', at: '2026-12-14T10:00:00Z' },
  ]
  const decided: [string, unknown][] = []
  await page.route('https://studio.e2e.invalid/**', (route) => {
    const r = route.request()
    const path = new URL(r.url()).pathname
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    if (path === '/v1/admin/creator-requests') return json({ requests })
    if (path.startsWith('/v1/admin/creator-requests/') && r.method() === 'PUT') {
      decided.push([decodeURIComponent(path.split('/').pop()!), r.postDataJSON()])
      return route.fulfill({ status: 204 })
    }
    return json({ drafts: [], reviewer: true, liveEditor: true, creator: true })
  })
  // Both have signed in to the game, so their accounts exist; neither has studio access yet.
  const people = [
    { sub: 's-me', email: 'maker@example.test', levels: ['owners'], enabled: true },
    { sub: 's-ivy', email: 'ivy@example.test', levels: [] as string[], enabled: true },
  ]
  await adminApis(page, people)
  await page.goto(`${baseURL}create/`)
  await page.getByRole('tab', { name: 'Admin' }).click()

  const list = page.getByRole('list', { name: 'Creator requests' })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await expect(list.getByRole('listitem').first()).toContainText('ivy@example.test')
  await expect(list.getByRole('listitem').first()).toContainText('Ghost stories,')
  await expect(list.getByRole('listitem').nth(1)).toContainText('No note.')

  // Approving grants the creators level first, then clears the request.
  await page.getByRole('button', { name: 'Approve ivy@example.test' }).click()
  await expect(page.getByText('ivy@example.test is now a Creator.')).toBeVisible()
  expect(people[1]!.levels).toEqual(['creators'])
  await page.getByRole('button', { name: 'Dismiss rex@example.test' }).click()
  await expect(page.getByText("Dismissed rex@example.test's request.")).toBeVisible()
  expect(decided).toEqual([
    ['s-ivy', { decision: 'approved' }],
    ['s-rex', { decision: 'dismissed' }],
  ])
  await expect(page.getByText('No one is waiting.')).toBeVisible()
})

test('what a creator edits while a picture uploads is kept', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  // Hold each upload open until the test lets it go.
  let release = () => {}
  await page.route('https://studio.e2e.invalid/v1/images/**', async (route) => {
    await new Promise<void>((done) => { release = done })
    await route.fallback()
  })
  await page.goto(`${baseURL}create/`)
  await startCampaign(page, 'Seven Doors')
  await page.getByRole('button', { name: 'Days', exact: true }).click()
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const file = { name: 'door.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }

  await page.getByLabel('Upload a picture').setInputFiles(file)
  await expect(page.getByText('Stay on this page until it’s done')).toBeVisible()
  await page.getByLabel('Title', { exact: true }).fill('Typed while it uploaded')
  release()
  await expect(page.getByLabel('Describe the picture')).toBeVisible()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Typed while it uploaded')
  await expect.poll(() => JSON.stringify(api.saved())).toContain('Typed while it uploaded')
})
