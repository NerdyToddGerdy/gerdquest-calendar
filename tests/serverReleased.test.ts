// @vitest-environment node
// Paid campaigns in the app's registry (issue #3, step 2): pages come from the
// server a run at a time, are merged in as more unlock, and a device never
// holds a page the server hasn't released.
import { describe, expect, it } from 'vitest'
import {
  campaign,
  isPageLoaded,
  isServerReleased,
  loadCampaign,
  loadForRuns,
  registerCatalog,
  registerReleaseLoader,
  runsCovered,
  unlockedThrough,
} from '@questender/engine/campaign'
import { addDays } from '@questender/engine/calendar'
import { enemy } from '@questender/engine/content'
import { releasePack } from '@questender/engine/packRelease'
import type { Campaign, CampaignEntry } from '@questender/engine/types'

/** A copy of a bundled campaign under a new id, its own content ids renamed so they don't clash. */
function paidCopy(from: string, id: string): Campaign {
  const c = campaign(from)
  const own = Object.values(c.content ?? {}).flatMap((defs) => (defs as { id: string }[]).map((d) => d.id))
  let text = JSON.stringify(c)
  for (const x of own) text = text.split(`"${x}"`).join(`"${id}_${x}"`)
  return { ...JSON.parse(text), id }
}

function serve(c: Campaign) {
  const calls: (string | undefined)[] = []
  let today = ''
  const fetchRelease = async (start?: string) => {
    calls.push(start)
    return JSON.parse(JSON.stringify(releasePack(c, start ? unlockedThrough(c, start, today) : -1)))
  }
  const { pages: _p, content: _c, calendar: _k, legacy: _l, ...entry } = c
  registerCatalog(entry as CampaignEntry)
  registerReleaseLoader(c.id, fetchRelease)
  return { calls, setToday: (d: string) => void (today = d) }
}

describe('server-released campaigns', () => {
  it('loads with no pages before a run, then exactly the unlocked pages, growing day by day', async () => {
    const paid = paidCopy('thaw', 'paid-thaw')
    const srv = serve(paid)
    expect(isServerReleased('paid-thaw')).toBe(true)
    const start = '2027-02-01'
    srv.setToday('2027-02-03')

    // Choosing a campaign: heroes and dates, no page text.
    const chosen = await loadCampaign('paid-thaw')
    expect(srv.calls).toEqual([undefined])
    expect(chosen.pages).toHaveLength(paid.pages.length)
    expect(chosen.pages.some((_, i) => isPageLoaded(chosen, i))).toBe(false)

    // A run on its third day: pages 1–3, and the desk counts as covered.
    const runs = [{ campaignId: 'paid-thaw', startDate: start, dayIndex: 0 }]
    expect(runsCovered(runs, '2027-02-03')).toBe(false)
    await loadForRuns(runs, '2027-02-03')
    expect(srv.calls).toEqual([undefined, start])
    const c = campaign('paid-thaw')
    expect([0, 1, 2, 3].map((i) => isPageLoaded(c, i))).toEqual([true, true, true, false])
    expect(c.pages[1]).toEqual(paid.pages[1])
    expect(runsCovered(runs, '2027-02-03')).toBe(true)
    // Asked once per day: no second request.
    await loadForRuns(runs, '2027-02-03')
    expect(srv.calls).toHaveLength(2)

    // Two days on: two more pages, the earlier ones kept.
    srv.setToday('2027-02-05')
    expect(runsCovered(runs, '2027-02-05')).toBe(false)
    await loadForRuns(runs, '2027-02-05')
    const later = campaign('paid-thaw')
    expect([0, 4, 5].map((i) => isPageLoaded(later, i))).toEqual([true, true, false])
  })

  it("is covered once asked today, even if the server's day is behind the device's clock", async () => {
    const paid = paidCopy('newyear', 'paid-ny')
    const srv = serve(paid)
    srv.setToday('2027-01-02') // the server releases two pages…
    const runs = [{ campaignId: 'paid-ny', startDate: '2027-01-01', dayIndex: 0 }]
    await loadForRuns(runs, '2027-01-03') // …the device thinks it's the 3rd
    expect(isPageLoaded(campaign('paid-ny'), 2)).toBe(false)
    expect(runsCovered(runs, '2027-01-03')).toBe(true) // no endless loading
    expect(runsCovered(runs, addDays('2027-01-03', 1))).toBe(false)
  })

  it('registers foes only as their pages are released', async () => {
    const paid = paidCopy('santa', 'paid-santa')
    const srv = serve(paid)
    const lastFight = paid.pages.findLastIndex((p) => p.combat)
    const boss = paid.pages[lastFight]!.combat!.enemies.find((e) => !paid.pages.slice(0, lastFight).some((p) => p.combat?.enemies.includes(e)))!
    expect(boss).toBeTruthy()
    srv.setToday('2027-12-02')
    await loadForRuns([{ campaignId: 'paid-santa', startDate: '2027-12-01' }], '2027-12-02')
    expect(() => enemy(boss)).toThrow()
    srv.setToday('2028-01-30')
    await loadForRuns([{ campaignId: 'paid-santa', startDate: '2027-12-01' }], '2028-01-30')
    expect(enemy(boss).id).toBe(boss)
  })
})
