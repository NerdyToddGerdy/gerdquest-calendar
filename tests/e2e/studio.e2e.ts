import type { Page, Route } from '@playwright/test'
import { expect, test } from './fixtures'
import { PACK_FORMAT } from '@questender/engine/packFormat'

// The campaign studio (create/, ADR 0007) against a stand-in studio API: the
// door for signed-out and uninvited people, then a creator who builds a week
// starting on a Wednesday, adds a fight and an achievement, and plays it
// through in the play-test (the real engine, in a worker).

const DRAFT = 'abcdefghijklmnopqrstuv'
const idToken = `x.${Buffer.from(JSON.stringify({ email: 'maker@example.test' })).toString('base64url')}.y`
const session = { accessToken: 'a', idToken, refreshToken: 'r', expiresAt: Date.now() + 3_600_000 }

async function signedIn(page: Page) {
  await page.addInitScript((s) => localStorage.setItem('gerdquest.auth', JSON.stringify(s)), session)
}

/** A studio API that keeps one draft in memory and finds no problems. */
async function studioApi(page: Page, o: { creator?: boolean } = {}) {
  let pack: Record<string, unknown> = { title: 'Seven Doors' }
  let revision = 0
  let status = 'draft'
  const draft = () => ({ id: DRAFT, title: String(pack.title), status, revision, problems: 0, updated: '2026-03-18T00:00:00Z' })
  const json = (route: Route, body: unknown, code = 200) => route.fulfill({ status: code, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('https://studio.e2e.invalid/**', async (route) => {
    const r = route.request()
    const path = new URL(r.url()).pathname
    if (o.creator === false) return json(route, { error: 'not_creator' }, 403)
    if (path === '/v1/drafts' && r.method() === 'GET') return json(route, { drafts: revision ? [draft()] : [], reviewer: false })
    if (path === '/v1/drafts' && r.method() === 'POST') return json(route, { draft: draft(), pack, problemList: ['pages: Invalid input'] }, 201)
    if (path === `/v1/drafts/${DRAFT}` && r.method() === 'GET') return json(route, { draft: draft(), pack, problemList: [] })
    if (path === `/v1/drafts/${DRAFT}` && r.method() === 'PUT') {
      pack = (r.postDataJSON() as { pack: Record<string, unknown> }).pack
      revision++
      return json(route, { draft: draft(), pack, problemList: [] })
    }
    if (path === `/v1/drafts/${DRAFT}/submit`) {
      status = 'submitted'
      return json(route, { draft: draft() })
    }
    return json(route, { error: 'not_found' }, 404)
  })
  return { saved: () => pack }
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

test('a creator builds a week from a Wednesday, adds a fight and an achievement, and plays it through', async ({ page, baseURL }) => {
  test.setTimeout(60_000)
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)

  await page.getByLabel('New campaign title').fill('Seven Doors')
  await page.getByRole('button', { name: 'Start a campaign' }).click()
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

  // Achievements: one for finishing.
  await page.getByRole('button', { name: 'Achievements', exact: true }).click()
  await page.getByRole('button', { name: 'Add an achievement' }).click()
  await expect(page.getByText('New achievement (Finish the campaign)', { exact: true })).toBeVisible()

  // Saved as it goes.
  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })
  const saved = api.saved() as { firstDate: string; pages: { combat?: unknown }[]; achievements: unknown[]; packFormat: number }
  expect(new Date(`${saved.firstDate}T00:00:00Z`).getUTCDay()).toBe(3)
  expect(saved.pages).toHaveLength(7)
  expect(saved.pages[2]!.combat).toBeTruthy()
  expect(saved.achievements).toHaveLength(1)
  expect(saved.packFormat).toBe(PACK_FORMAT)

  // Play-test: every day, to the end, with the real rules.
  await page.getByRole('button', { name: /Check and send/ }).click()
  await page.getByRole('button', { name: 'Play it from day 1' }).click()
  const pt = page.getByRole('region', { name: 'Play-test' })
  const finished = pt.getByText('The campaign is finished')
  // Whatever the page offers next: a choice, a roll to confirm, a fight round, or the next day.
  const next = pt.getByRole('button', { name: /^(Go on|Confirm the roll|Start the fight|Roll the next round|Rest|Turn to the next day)$/ }).first()
  for (let guard = 0; guard < 120 && !(await finished.isVisible()); guard++) {
    await expect(next.or(finished).first()).toBeVisible()
    if (await finished.isVisible()) break
    const before = await pt.innerText()
    await next.click({ timeout: 2000 }).catch(() => {}) // re-rendered under the pointer: look again
    await expect.poll(() => pt.innerText()).not.toBe(before)
  }
  await expect(pt.getByText('The campaign is finished')).toBeVisible()
  await expect(pt.getByText(/Achievements earned so far: New achievement/)).toBeVisible()

  await page.getByRole('button', { name: 'Send for review' }).click()
  await expect(page.getByText('Sent for review.')).toBeVisible()
})

test('a creator gives an ability and a roll the same tags, typed with commas', async ({ page, baseURL }) => {
  await signedIn(page)
  const api = await studioApi(page)
  await page.goto(`${baseURL}create/`)
  await page.getByLabel('New campaign title').fill('Seven Doors')
  await page.getByRole('button', { name: 'Start a campaign' }).click()

  // Characters: an always-on ability for lock rolls.
  await page.getByRole('button', { name: 'Characters', exact: true }).click()
  await page.getByRole('button', { name: 'Add an ability' }).click()
  await page.getByText('New ability', { exact: true }).click() // open it
  const abilityTags = page.getByLabel('Tags', { exact: true })
  await abilityTags.pressSequentially('lockpick, stealth')
  await expect(abilityTags).toHaveValue('lockpick, stealth')

  // Days: day 1's choice becomes a roll tagged for it; the hint names the ability's tags.
  await page.getByRole('button', { name: 'Days', exact: true }).click()
  await page.getByLabel('Roll a skill check').check()
  const rollTags = page.getByLabel('Roll tags (optional)')
  await expect(page.getByText(/This campaign's abilities look for: lockpick, stealth/)).toBeVisible()
  await rollTags.pressSequentially('lockpick, ')
  await expect(rollTags).toHaveValue('lockpick, ')

  await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 10_000 })
  const saved = api.saved() as { pages: { steps: { options: { check?: { tags?: string[] } }[] }[] }[]; content: { abilities: { tags: string[] }[] } }
  expect(saved.content.abilities[0]!.tags).toEqual(['lockpick', 'stealth'])
  expect(saved.pages[0]!.steps[0]!.options[0]!.check!.tags).toEqual(['lockpick'])
})
