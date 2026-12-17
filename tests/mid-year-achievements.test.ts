// Achievements for the middle of a long year: days played, pages finished, weekly
// chests, wax seals and halfway through a year-long campaign. None needs days in a row.
import { describe, expect, it } from 'vitest'
import { addDays } from '@questender/engine/calendar'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { campaign, pageTotal } from '@questender/engine/campaign'
import { newlyEarned, type AchievementContext } from '@questender/engine/achievements'
import { emptyProgress, type Progress } from '@questender/engine/progress'
import { emptyRank, type Completion } from '@questender/engine/rank'
import type { GameState } from '@questender/engine/types'
import { newRun } from './helpers/play'

const TODAY = '2027-06-01'
const days = (n: number) => Array.from({ length: n }, (_, i) => addDays('2026-01-01', i))
const ctx = (p: Partial<Progress>, states: GameState[] = []): AchievementContext => ({ states, progress: { ...emptyProgress(), ...p }, today: TODAY })
const has = (c: AchievementContext, id: string) => newlyEarned(c).includes(id)
const page = (i: number, sealed: boolean): Completion => {
  const d = addDays('2026-01-01', i)
  return { slot: `s${i % 5}`, campaignId: 'x', page: i, date: d, end: d, at: Date.parse(`${d}T12:00:00Z`), day: sealed ? d : addDays(d, 3) }
}
const withPages = (n: number, sealedDays = 0) => ({ rank: { ...emptyRank(), completions: Array.from({ length: n }, (_, i) => page(i, i < sealedDays)) } })

describe('days played', () => {
  it.each([
    ['month-of-pages', 30],
    ['hundred-days', 100],
    ['two-hundred-days', 200],
  ])('%s at %i different days, not one before', (id, n) => {
    expect(has(ctx({ days: days(n - 1) }), id)).toBe(false)
    expect(has(ctx({ days: days(n) }), id)).toBe(true)
  })
})

describe('pages finished across campaigns', () => {
  it.each([
    ['five-hundred-pages', 500],
    ['thousand-pages', 1000],
  ])('%s at %i pages', (id, n) => {
    expect(has(ctx(withPages(n - 1)), id)).toBe(false)
    expect(has(ctx(withPages(n)), id)).toBe(true)
  })
  it('counts the pages runs on the desk have journalled, before Rank has recorded them', () => {
    const s = newRun(BUNDLED_CATALOG[0]!.id)
    const journalled = { ...s, journal: Array.from({ length: 500 }, (_, i) => ({ page: i, date: addDays(s.startDate, i), lines: [] })) }
    expect(has(ctx({}, [journalled]), 'five-hundred-pages')).toBe(true)
  })
})

describe('weekly chests', () => {
  const chests = (n: number) => Array.from({ length: n }, (_, i) => ({ week: addDays('2026-01-05', 7 * i), campaignId: 'x', date: addDays('2026-01-05', 7 * i) }))
  it.each([
    ['ten-chests', 10],
    ['half-year-chests', 26],
  ])('%s at %i chests', (id, n) => {
    expect(has(ctx({ chests: chests(n - 1) }), id)).toBe(false)
    expect(has(ctx({ chests: chests(n) }), id)).toBe(true)
  })
})

describe('wax seals', () => {
  it('fifty seals: pages sealed on 50 different days (late pages don’t count)', () => {
    expect(has(ctx(withPages(80, 49)), 'fifty-seals')).toBe(false)
    expect(has(ctx(withPages(80, 50)), 'fifty-seals')).toBe(true)
  })
  it('first gold: one gold day', () => {
    expect(has(ctx(withPages(1, 1)), 'first-gold')).toBe(false)
    expect(has(ctx({ rank: { ...emptyRank(), golds: [{ day: '2026-02-01', campaigns: 2, at: 0 }] } }), 'first-gold')).toBe(true)
  })
})

describe('halfway along', () => {
  // A year-long campaign (no season, a long run of pages), picked from data.
  const id = BUNDLED_CATALOG.find((e) => !campaign(e.id).season && campaign(e.id).pages.length >= 200)!.id
  const at = (index: number): GameState => ({ ...newRun(id), dayIndex: index })
  const half = Math.floor(pageTotal(campaign(id), newRun(id).startDate) / 2)
  it('earned on reaching the middle page of a year-long campaign', () => {
    expect(has(ctx({}, [at(half - 1)]), 'halfway-along')).toBe(false)
    expect(has(ctx({}, [at(half)]), 'halfway-along')).toBe(true)
  })
  it('not for a short seasonal campaign', () => {
    const short = BUNDLED_CATALOG.find((e) => campaign(e.id).season)!.id
    expect(has(ctx({}, [{ ...newRun(short), dayIndex: 20 }]), 'halfway-along')).toBe(false)
  })
})
