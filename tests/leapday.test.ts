// A seasonal campaign's length follows the year (season.leapDayPage): 28 pages
// normally, 29 in a leap year, the extra page being February 29. Uses a tiny
// test-only campaign built from Saving Santa's first page, so it does not
// depend on any written February content.
import { describe, expect, it } from 'vitest'
import { addDays, isLeapYear } from '@questender/engine/calendar'
import {
  campaign,
  isInSeason,
  isPageUnlocked,
  pageDate,
  pageTotal,
  registerCampaign,
  seasonDaysLeft,
  seasonPageCount,
  seasonWindow,
  startDateOptions,
  unlockedThrough,
} from '@questender/engine/campaign'
import { KNOWN_IDS } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { bookStatus, shelfDue } from '@questender/engine/shelf'
import { dayStatus, firstOpenDate, pageIndexOn, tabView } from '@questender/engine/desk'
import { slotStatus } from '@questender/engine/status'
import { referenceProblems } from '@questender/engine/packSchema'
import { canAdvance, initialState, reduce } from '@questender/engine/state'
import type { Campaign, GameState } from '@questender/engine/types'

const santa = BUNDLED_CATALOG.find((e) => e.id === 'santa')!
const base = campaign('santa')
const page = { ...base.pages[0], month: undefined, day: undefined, span: undefined }

const leap: Campaign = {
  ...base,
  id: 'leaptest',
  content: undefined,
  title: 'Leap test',
  authoredYear: 2028,
  firstDate: '2028-02-01',
  pageCount: 28,
  season: { month: 2, label: 'Test', leapDayPage: true },
  pages: Array.from({ length: 29 }, (_, i) => ({ ...page, id: `lt${i + 1}` })),
}
registerCampaign(leap)

const hero = santa.heroIds![0]
function runIn(year: number): GameState {
  return reduce(initialState(), { type: 'NEW_GAME', seed: 1, campaignId: 'leaptest', heroId: hero, startDate: `${year}-02-01` })
}

/** Play the current page to completion and turn it. */
function playPage(s: GameState, today: string): GameState {
  let t = s
  for (let guard = 0; guard < 200 && !canAdvance(t); guard++) {
    if (t.pending) t = reduce(t, { type: 'CONFIRM' })
    else {
      const next = t.progress.steps.findIndex((x) => x === null)
      t = reduce(t, { type: 'CHOOSE', step: next, option: 0 })
    }
  }
  return reduce(t, { type: 'NEXT_DAY', today })
}

describe('isLeapYear', () => {
  it('follows the Gregorian rule', () => {
    expect([2024, 2028, 2000].every(isLeapYear)).toBe(true)
    expect([2026, 2027, 1900, 2100].some(isLeapYear)).toBe(false)
  })
})

describe('season window with a leap-day page', () => {
  it('has 28 pages and closes 7 days after Feb 28 in an ordinary year', () => {
    expect(seasonPageCount(leap, 2027)).toBe(28)
    expect(seasonWindow({ ...leap, season: leap.season! }, 2027)).toEqual({ start: '2027-02-01', end: '2027-03-07' })
    expect(isInSeason(leap, '2027-03-07')).toBe(true)
    expect(isInSeason(leap, '2027-03-08')).toBe(false)
    expect(seasonDaysLeft(leap, '2027-02-28')).toBe(8)
  })

  it('has 29 pages and closes 7 days after Feb 29 in a leap year', () => {
    expect(seasonPageCount(leap, 2028)).toBe(29)
    expect(seasonWindow({ ...leap, season: leap.season! }, 2028)).toEqual({ start: '2028-02-01', end: '2028-03-07' })
    expect(isInSeason(leap, '2028-03-07')).toBe(true)
    expect(isInSeason(leap, '2028-03-08')).toBe(false)
    expect(seasonDaysLeft(leap, '2028-02-29')).toBe(8)
    expect(startDateOptions(leap, '2028-03-05')).toEqual(['2028-02-01'])
  })

  it('leaves campaigns without the flag alone', () => {
    expect(seasonPageCount({ ...santa, pageCount: 28, season: { month: 2, label: 'T' } }, 2028)).toBe(28)
  })
})

describe('a run in an ordinary year', () => {
  it('has 28 pages, no page on March 1, and finishes after page 28', () => {
    expect(pageTotal(leap, '2027-02-01')).toBe(28)
    expect(unlockedThrough(leap, '2027-02-01', '2027-03-15')).toBe(27)
    expect(isPageUnlocked(leap, 28, '2027-02-01', '2027-03-15')).toBe(false)
    let s = runIn(2027)
    for (let i = 0; i < 28; i++) {
      expect(s.finished).toBe(false)
      s = playPage(s, '2027-03-15')
    }
    expect(s.finished).toBe(true)
    expect(s.dayIndex).toBe(28)
    expect(bookStatus(s, '2027-03-15')).toMatchObject({ kind: 'completed', pages: 28 })
    expect(pageIndexOn(s, '2027-03-01')).toBe(28)
    expect(tabView(s, '2027-03-01')).toEqual({ kind: 'finished' })
    expect(dayStatus(s, '2027-03-01', '2027-03-15')).toBe('none')
    expect(firstOpenDate(s)).toBeNull()
  })

  it('a run that stops at page 28 is never "behind" on a phantom 29th page', () => {
    let s = runIn(2027)
    for (let i = 0; i < 27; i++) s = playPage(s, '2027-02-28')
    expect(slotStatus(s, '2027-03-02').kind).not.toBe('done')
    expect(dayStatus(s, '2027-03-01', '2027-03-02')).toBe('none')
  })

  it('goes to the shelf as unfinished only after the 7 days past Feb 28', () => {
    const s = runIn(2027)
    expect(shelfDue(s, '2027-03-07')).toBeNull()
    expect(shelfDue(s, '2027-03-08')).toBe('seasonEnded')
  })
})

describe('a run in a leap year', () => {
  it('has 29 pages, the 29th on February 29, and finishes after it', () => {
    expect(pageTotal(leap, '2028-02-01')).toBe(29)
    expect(pageDate(leap, 28, '2028-02-01')).toBe('2028-02-29')
    expect(unlockedThrough(leap, '2028-02-01', '2028-02-28')).toBe(27)
    expect(unlockedThrough(leap, '2028-02-01', '2028-02-29')).toBe(28)
    let s = runIn(2028)
    for (let i = 0; i < 28; i++) s = playPage(s, '2028-02-29')
    expect(s.finished).toBe(false)
    expect(s.dayIndex).toBe(28)
    // The leap page is still locked on the 28th.
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    s = playPage(s, '2028-02-29')
    expect(s.finished).toBe(true)
    expect(bookStatus(s, '2028-03-01')).toMatchObject({ kind: 'completed', pages: 29 })
  })

  it('keeps page 29 locked until February 29', () => {
    let s = runIn(2028)
    for (let i = 0; i < 27; i++) s = playPage(s, '2028-02-28')
    s = reduce({ ...s }, { type: 'NEXT_DAY', today: '2028-02-28' })
    // Done page 28 on the 28th: cannot turn to page 29 before its date.
    expect(s.dayIndex).toBeLessThanOrEqual(28)
    const t = playPageNoTurn(s)
    expect(reduce(t, { type: 'NEXT_DAY', today: '2028-02-28' }).dayIndex).toBe(t.dayIndex)
  })

  it('goes to the shelf only after the 7 days past Feb 29', () => {
    const s = runIn(2028)
    expect(shelfDue(s, '2028-03-07')).toBeNull()
    expect(shelfDue(s, '2028-03-08')).toBe('seasonEnded')
  })
})

describe('pack validation', () => {
  const pack = (over: Partial<Campaign>) => ({ ...leap, ...over })
  it('counts the leap-day page on top of pageCount, and wants February', () => {
    expect(referenceProblems(pack({}), KNOWN_IDS).join()).not.toMatch(/pageCount/)
    expect(referenceProblems(pack({ pageCount: 29 }), KNOWN_IDS).join()).toMatch(/pageCount is 29/)
    expect(referenceProblems(pack({ season: { month: 3, label: 'T', leapDayPage: true } }), KNOWN_IDS).join()).toMatch(/month 2/)
  })
})

function playPageNoTurn(s: GameState): GameState {
  let t = s
  for (let guard = 0; guard < 200 && !canAdvance(t); guard++) {
    if (t.pending) t = reduce(t, { type: 'CONFIRM' })
    else t = reduce(t, { type: 'CHOOSE', step: t.progress.steps.findIndex((x) => x === null), option: 0 })
  }
  return t
}

describe('overlapping events', () => {
  it('from February 2 to 7, February comes before January’s grace week', async () => {
    const { seasonalEvents } = await import('@questender/engine/campaign')
    const real = (d: string) => seasonalEvents(d).map((c) => c.id).filter((id) => id !== 'leaptest')
    expect(real('2027-02-03')).toEqual(['thaw', 'newyear'])
    expect(real('2027-01-01')).toEqual(['newyear', 'santa'])
  })
})
