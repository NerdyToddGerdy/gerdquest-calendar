// Seasonal campaigns (a `season` in the catalog): one page a day from the 1st
// of their month, open to start for the month plus a week, the same pacing
// every time, and achievements for playing each page on its day and coming
// back the next year. Covers every seasonal campaign, and every monthly one
// still to come (#125), with no new test code.
import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, parseISO } from '@questender/engine/calendar'
import {
  authoredDate,
  availableCatalog,
  defaultStartDate,
  eventsToStart,
  isInSeason,
  pageDate,
  pageSpan,
  pageTotal,
  SEASON_GRACE_DAYS,
  seasonalEvents,
  seasonDaysLeft,
  seasonWindow,
  startDateOptions,
  unlockedThrough,
} from '@questender/engine/campaign'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { allAchievements, everyPageOnItsDay, seasonYears, type AchievementContext } from '@questender/engine/achievements'
import { emptyProgress } from '@questender/engine/progress'
import { keepsakesEarned, rewardTheme } from '@questender/engine/rewards'
import { canAdvance, reduce } from '@questender/engine/state'
import type { Campaign, CampaignEntry, GameState } from '@questender/engine/types'
import { campaignsWhere, effectsOf } from '../helpers/content'
import { finishPage, newRun, playRun, startFor } from '../helpers/play'

const SEASONAL = campaignsWhere((e) => !!e.season)
const named = (cs: Campaign[]) => cs.map((c) => [c.id, c] as const)
const ORDINARY = 2027
const LEAP = 2028
const daysInMonth = (year: number, month: number) => parseISO(addDays(`${year + (month === 12 ? 1 : 0)}-${String((month % 12) + 1).padStart(2, '0')}-01`, -1)).day
/** Every date a run started on `start` has a page on. */
const runDates = (c: Campaign, start: string) => Array.from({ length: pageTotal(c, start) }, (_, i) => addDays(start, i))

describe.each(named(SEASONAL))('%s: the calendar', (_id, c) => {
  const month = c.season!.month

  it('has one page a day from the 1st of its month, no weekend pages, and no more than the month has', () => {
    expect(c.firstDate.slice(5)).toBe(`${String(month).padStart(2, '0')}-01`)
    c.pages.forEach((p, i) => {
      expect(authoredDate(c, i), p.id).toBe(addDays(c.firstDate, i))
      expect(pageSpan(c, i), p.id).toBe(1)
    })
    expect(c.pageCount).toBeLessThanOrEqual(daysInMonth(ORDINARY, month))
  })

  it('lands each page on the same date every year', () => {
    for (const year of [ORDINARY, LEAP, 2031]) {
      const start = startFor(c.id, year)
      runDates(c, start).forEach((d, i) => expect(pageDate(c, i, start)).toBe(d))
      expect(parseISO(runDates(c, start).at(-1)!).month).toBe(month)
    }
  })

  it('adds its leap-day page only in leap years, as a quiet epilogue', () => {
    expect(pageTotal(c, startFor(c.id, ORDINARY))).toBe(c.pageCount)
    if (!c.season!.leapDayPage) return expect(pageTotal(c, startFor(c.id, LEAP))).toBe(c.pageCount)
    expect(pageTotal(c, startFor(c.id, LEAP))).toBe(c.pageCount + 1)
    const leap = c.pages.at(-1)!
    expect(leap.combat).toBeUndefined()
    expect(leap.rest).toBeFalsy()
    expect(effectsOf(leap).some((e) => e.type === 'levelUp')).toBe(false)
  })
})

describe.each(named(SEASONAL))('%s: the season to start it', (id, c) => {
  it('opens on the 1st and closes a week after its last page, in ordinary and leap years', () => {
    for (const year of [ORDINARY, LEAP]) {
      const start = startFor(id, year)
      const last = runDates(c, start).at(-1)!
      expect(seasonWindow(c as CampaignEntry & { season: NonNullable<CampaignEntry['season']> }, year)).toEqual({ start, end: addDays(last, SEASON_GRACE_DAYS) })
      expect(isInSeason(c, addDays(start, -1))).toBe(false)
      expect(isInSeason(c, start)).toBe(true)
      expect(isInSeason(c, addDays(last, SEASON_GRACE_DAYS))).toBe(true)
      expect(isInSeason(c, addDays(last, SEASON_GRACE_DAYS + 1))).toBe(false)
      expect(seasonDaysLeft(c, start)).toBe(daysBetween(start, last) + 1 + SEASON_GRACE_DAYS)
      expect(seasonDaysLeft(c, addDays(start, -1))).toBe(0)
      expect(seasonalEvents(addDays(start, 10)).map((e) => e.id)).toContain(id)
      expect(availableCatalog(addDays(start, 10)).map((e) => e.id)).toContain(id)
      expect(availableCatalog(addDays(start, -1)).map((e) => e.id)).not.toContain(id)
    }
  })

  it('always begins on the 1st, however late in the season you start', () => {
    const start = startFor(id, ORDINARY)
    const end = addDays(runDates(c, start).at(-1)!, SEASON_GRACE_DAYS)
    for (const today of [start, addDays(start, 9), end]) {
      expect(defaultStartDate(c, today)).toBe(start)
      expect(startDateOptions(c, today)).toEqual([start])
    }
    expect(startDateOptions(c, addDays(start, -1))).toEqual([])
    expect(startDateOptions(c, addDays(end, 1))).toEqual([])
    // Starting on the 10th leaves ten pages open to catch up on.
    expect(unlockedThrough(c, start, addDays(start, 9))).toBe(9)
    expect(unlockedThrough(c, start, addDays(start, -1))).toBe(-1)
  })

  it('is flagged as an event until this year’s run is on the desk, and again next year', () => {
    const start = startFor(id, ORDINARY)
    const on = (today: string, runs: { campaignId: string; startDate: string }[]) => eventsToStart(today, runs).some((e) => e.id === id)
    expect(on(start, [])).toBe(true)
    expect(on(start, [{ campaignId: id, startDate: start }])).toBe(false)
    expect(on(start, [{ campaignId: 'some-other-campaign', startDate: start }])).toBe(true)
    expect(on(startFor(id, ORDINARY + 1), [{ campaignId: id, startDate: start }])).toBe(true)
    expect(on(addDays(start, -1), [])).toBe(false)
  })

  it('opens pages on their day only', () => {
    const start = startFor(id, ORDINARY)
    const s = finishPage(newRun(id, { startDate: start }))
    expect(canAdvance(s)).toBe(true)
    expect(reduce(s, { type: 'NEXT_DAY', today: start }).dayIndex).toBe(0)
    expect(reduce(s, { type: 'NEXT_DAY', today: addDays(start, 1) }).dayIndex).toBe(1)
  })
})

describe.each(named(SEASONAL))('%s: pacing', (_id, c) => {
  const pages = (test: (i: number) => boolean) => c.pages.flatMap((_, i) => (test(i) ? [i + 1] : []))
  const bosses = pages((i) => c.pages[i].combat?.enemies.length === 1)
  const rests = pages((i) => !!c.pages[i].rest)
  const levelUps = pages((i) => effectsOf(c.pages[i]).some((e) => e.type === 'levelUp'))

  it('closes each of the first three weeks with a boss, after a rest, and saves a boss for the final week', () => {
    // The third week's boss may come a day early, on the 20th (March's falls on the equinox).
    expect(bosses.slice(0, 2)).toEqual([7, 14])
    expect([20, 21]).toContain(bosses[2])
    for (const b of bosses.slice(0, 3)) expect(rests, `rest before the boss on page ${b}`).toContain(b - 1)
    expect(bosses.at(-1)!).toBeGreaterThan(c.pageCount - 7)
  })

  it('levels up twice, each time on a rest', () => {
    expect(levelUps).toHaveLength(2)
    for (const p of levelUps) expect(rests).toContain(p)
  })
})

describe.each(named(SEASONAL))('%s: rewards and achievements', (id, c) => {
  const runs = {
    ordinary: playRun(id, { year: ORDINARY, policy: 'greedy', seed: 7 }),
    leap: playRun(id, { year: LEAP, policy: 'greedy', seed: 8 }),
  }
  const ctx = (states: GameState[], days: string[] = []): AchievementContext => ({ states, progress: { ...emptyProgress(), days }, today: '2029-12-31' })
  const earned = (x: AchievementContext) => new Set(allAchievements().filter((a) => a.check(x)).map((a) => a.id))
  const minus = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x))
  const all = runDates(c, runs.ordinary.startDate)

  it('gives every keepsake within its shortest month', () => {
    const keepsakes = rewardTheme(id).keepsakes
    expect(keepsakes.length).toBeGreaterThan(0)
    expect(Math.max(...keepsakes.map((k) => k.days))).toBeLessThanOrEqual(c.pageCount)
    expect(keepsakesEarned(id, c.pageCount)).toHaveLength(keepsakes.length)
  })

  it('counts a run as every page on its day only when no day was missed', () => {
    expect(everyPageOnItsDay(runs.ordinary, all)).toBe(true)
    expect(everyPageOnItsDay(runs.ordinary, all.slice(1))).toBe(false)
    expect(everyPageOnItsDay({ ...runs.ordinary, finished: false }, all)).toBe(false)
    expect(everyPageOnItsDay(runs.leap, runDates(c, runs.leap.startDate))).toBe(true)
    expect(everyPageOnItsDay(runs.leap, runDates(c, runs.ordinary.startDate))).toBe(false)
    // …and some achievement of this campaign rewards exactly that.
    expect(minus(earned(ctx([runs.ordinary], all)), earned(ctx([runs.ordinary], all.slice(1)))).length).toBeGreaterThan(0)
  })

  it('counts the years it was begun in, and rewards coming back', () => {
    expect(seasonYears([runs.ordinary, runs.ordinary], id)).toBe(1)
    expect(seasonYears([runs.ordinary, runs.leap], id)).toBe(2)
    expect(minus(earned(ctx([runs.ordinary, runs.leap])), earned(ctx([runs.ordinary, runs.ordinary]))).length).toBeGreaterThan(0)
  })

  it('lets every one of its achievements be earned by playing it', () => {
    const days = [...all, ...runDates(c, runs.leap.startDate)]
    const got = earned(ctx([runs.ordinary, runs.leap], days))
    const own = allAchievements().filter((a) => a.campaign === id)
    expect(own.length).toBeGreaterThan(1)
    expect(own.filter((a) => !got.has(a.id)).map((a) => a.id)).toEqual([])
    expect(earned(ctx([{ ...runs.ordinary, finished: false }])).has(`finish-${id}`)).toBe(false)
  })
})

describe('the season window, for any month', () => {
  const template = BUNDLED_CATALOG.find((e) => e.season)!
  const month = (m: number, pageCount: number) => ({ ...template, id: `t${m}`, pageCount, season: { month: m, label: 'Test' } })

  it('closes a week after the last page, for any month length', () => {
    expect(SEASON_GRACE_DAYS).toBe(7)
    expect(seasonWindow(month(1, 31), 2027)).toEqual({ start: '2027-01-01', end: '2027-02-07' })
    expect(seasonWindow(month(2, 28), 2027).end).toBe('2027-03-07')
    expect(seasonWindow(month(11, 30), 2027).end).toBe('2027-12-07')
  })

  it('runs over New Year into the next year, and starts in the season that is open', () => {
    const dec = month(12, 31)
    expect(isInSeason(dec, '2028-01-07')).toBe(true)
    expect(isInSeason(dec, '2028-01-08')).toBe(false)
    expect(defaultStartDate(dec, '2028-01-05')).toBe('2027-12-01')
  })

  it('keeps every year-round campaign available all year, and counts no season days for them', () => {
    for (const today of ['2026-03-04', '2026-12-25', '2027-01-01']) {
      const ids = availableCatalog(today).map((c) => c.id)
      for (const e of BUNDLED_CATALOG.filter((x) => !x.season)) {
        expect(ids).toContain(e.id)
        expect(seasonDaysLeft(e, today)).toBe(0)
      }
    }
  })
})
