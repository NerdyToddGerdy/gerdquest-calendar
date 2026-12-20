import { describe, expect, it } from 'vitest'
import { addDays, type ISODate } from '@questender/engine/calendar'
import {
  activeOn,
  bestWindow,
  daySeal,
  effectiveDay,
  emptyRank,
  endPause,
  goldXp,
  isSealed,
  levelFromXp,
  mergeRank,
  pageXp,
  pauseSlotUntil,
  pauseUntil,
  rankStatus,
  recordCompletions,
  sanitizeRank,
  sealedDaysInWindow,
  stickersEarned,
  titleFor,
  totalXp,
  unlocksAt,
  welcomeOwed,
  windowNudge,
  xpForLevel,
  type Completion,
  type RankRecord,
  type RunPages,
} from '@questender/engine/rank'
import { RANK_CONFIG } from '@questender/engine/rankConfig'

// Times are UTC here: the player's "local day" is the UTC date.
const utcDay = (ms: number): ISODate => new Date(ms).toISOString().slice(0, 10)
const at = (day: ISODate, hh = 12, mm = 0) => Date.parse(`${day}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`)

const D0 = '2027-01-04' // a Monday

/** A completion of `slot`'s page dated `date`, done at `when`. */
function done(slot: string, page: number, date: ISODate, when: number | null): Completion {
  return { slot, campaignId: slot, page, date, end: date, at: when, day: when === null ? null : effectiveDay(when, utcDay) }
}

function rec(completions: Completion[], extra: Partial<RankRecord> = {}): RankRecord {
  return { ...emptyRank(), completions, ...extra }
}

/** One sealed page per day for `n` days ending the day before `day`. */
function sealedRun(slot: string, day: ISODate, n: number): Completion[] {
  return Array.from({ length: n }, (_, i) => {
    const d = addDays(day, -(n - i))
    return done(slot, i, d, at(d))
  })
}

function run(slot: string, done: { page: number; date: ISODate }[], over: Partial<RunPages> = {}): RunPages {
  return { slot, campaignId: slot, first: '2026-01-01', last: '2028-01-01', finished: false, done: done.map((d) => ({ ...d, end: d.date })), ...over }
}

describe('seals and the grace period', () => {
  it('a page finished at exactly midnight counts for the day before (grace)', () => {
    expect(effectiveDay(at('2027-01-05', 0, 0), utcDay)).toBe('2027-01-04')
  })
  it('inside the grace window still counts for the day before', () => {
    expect(RANK_CONFIG.graceMinutes).toBe(60)
    expect(effectiveDay(at('2027-01-05', 0, 59), utcDay)).toBe('2027-01-04')
    expect(isSealed(done('a', 0, '2027-01-04', at('2027-01-05', 0, 59)))).toBe(true)
  })
  it('after the grace window the page is late', () => {
    expect(effectiveDay(at('2027-01-05', 1, 0), utcDay)).toBe('2027-01-05')
    expect(isSealed(done('a', 0, '2027-01-04', at('2027-01-05', 1, 1)))).toBe(false)
  })
  it('just after midnight, the page whose day has just begun seals too (the grace hour never costs a seal)', () => {
    const day = '2027-01-05'
    const r = recordCompletions(rec([]), [run('a', [{ page: 0, date: day }])], at(day, 0, 20), utcDay).record
    expect(r.completions[0]!.day).toBe(day)
    expect(isSealed(r.completions[0]!)).toBe(true)
    // Yesterday's page finished in the same minutes still counts for yesterday.
    const y = recordCompletions(rec([]), [run('b', [{ page: 0, date: '2027-01-04' }])], at(day, 0, 20), utcDay).record
    expect(y.completions[0]!.day).toBe('2027-01-04')
    expect(isSealed(y.completions[0]!)).toBe(true)
  })
  it('a page from two days ago is still late just after midnight', () => {
    const r = recordCompletions(rec([]), [run('a', [{ page: 0, date: '2027-01-03' }])], at('2027-01-05', 0, 20), utcDay).record
    expect(isSealed(r.completions[0]!)).toBe(false)
  })
  it('a weekend page seals on either of its days', () => {
    const c: Completion = { ...done('a', 0, '2027-01-09', at('2027-01-10')), end: '2027-01-10' }
    expect(isSealed(c)).toBe(true)
  })
  it('device clock changes later do not change seal status (the day is stored)', () => {
    const r = recordCompletions(rec([]), [run('a', [{ page: 0, date: D0 }])], at(D0), utcDay).record
    // Re-reading with a different "local day" function changes nothing: status comes from the stored day.
    expect(isSealed(r.completions[0]!)).toBe(true)
    const again = recordCompletions(r, [run('a', [{ page: 0, date: D0 }])], at('2030-01-01'), () => '1999-01-01')
    expect(again.record).toBe(r)
    expect(isSealed(again.record.completions[0]!)).toBe(true)
  })
})

describe('the multiplier', () => {
  const today = addDays(D0, 10)
  it.each([
    [0, 1.0, 10],
    [3, 1.15, 12],
    [5, 1.25, 13],
    [7, 1.35, 14],
  ])('with %i sealed days in the window: %fx', (n, mult, xp) => {
    // n−1 sealed days before, then today's page sealed (counts itself) when n>0; or a late page when n=0.
    const before = n > 0 ? sealedRun('a', today, n - 1) : []
    const page = n > 0 ? done('b', 0, today, at(today)) : done('b', 0, addDays(today, -30), at(today))
    const x = pageXp(rec([...before, page])).find((p) => p.completion === page)!
    expect(x.multiplier).toBeCloseTo(mult)
    expect(x.xp).toBe(xp)
  })
  it('caps at the window (eight sealed days still 1.35x)', () => {
    const page = done('b', 0, today, at(today))
    const x = pageXp(rec([...sealedRun('a', today, 8), page])).find((p) => p.completion === page)!
    expect(x.multiplier).toBeCloseTo(1.35)
  })
  it('skips paused days, so a holiday keeps the multiplier', () => {
    // Sealed 6 days, then a 5-day pause, then today.
    const sealStart = addDays(today, -11)
    const sealed = Array.from({ length: 6 }, (_, i) => done('a', i, addDays(sealStart, i), at(addDays(sealStart, i))))
    const pauses = [{ from: addDays(today, -5), until: addDays(today, -1) }]
    const page = done('b', 0, today, at(today))
    const x = pageXp(rec([...sealed, page], { pauses })).find((p) => p.completion === page)!
    expect(x.multiplier).toBeCloseTo(1.35)
    // Without the pause only the newest old seal is still in the window.
    expect(pageXp(rec([...sealed, page])).find((p) => p.completion === page)!.multiplier).toBeCloseTo(1.1)
  })
  it('two completions on the same day share the multiplier once the day is sealed', () => {
    const first = done('a', 0, today, at(today, 9))
    const second = done('b', 0, today, at(today, 10))
    const xs = pageXp(rec([...sealedRun('c', today, 2), first, second]))
    expect(xs.find((p) => p.completion === first)!.multiplier).toBeCloseTo(1.15)
    expect(xs.find((p) => p.completion === second)!.multiplier).toBeCloseTo(1.15)
  })
  it("a catch-up page before the day's first seal gets the lower multiplier", () => {
    const catchUp = done('a', 0, addDays(today, -20), at(today, 8))
    const seal = done('b', 0, today, at(today, 9))
    const xs = pageXp(rec([...sealedRun('c', today, 2), catchUp, seal]))
    expect(xs.find((p) => p.completion === catchUp)!.multiplier).toBeCloseTo(1.1)
    expect(xs.find((p) => p.completion === seal)!.multiplier).toBeCloseTo(1.15)
  })
  it('a page keeps its XP when later seals arrive (computed as of its own completion)', () => {
    const page = done('a', 0, today, at(today, 9))
    const before = pageXp(rec([page]))[0]!.xp
    const later = [1, 2, 3].map((i) => done('a', i, addDays(today, i), at(addDays(today, i))))
    expect(pageXp(rec([page, ...later])).find((p) => p.completion === page)!.xp).toBe(before)
  })
  it('catch-up pages earn base XP and never make a seal', () => {
    const late = done('a', 0, addDays(D0, -3), at(D0))
    expect(isSealed(late)).toBe(false)
    expect(pageXp(rec([late]))[0]!.xp).toBe(10)
    expect(daySeal(rec([late]), D0)).toBeNull()
    expect(daySeal(rec([late]), addDays(D0, -3))).toEqual({ kind: 'late' })
  })
  it('diminishing base XP is off by default and halves pages after the first two when on', () => {
    expect(RANK_CONFIG.diminishing.enabled).toBe(false)
    const pages = [9, 10, 11].map((h, i) => done(`s${i}`, 0, addDays(D0, -30), at(D0, h)))
    expect(pageXp(rec(pages)).map((p) => p.xp)).toEqual([10, 10, 10])
    expect(pageXp(rec(pages), { diminishing: { enabled: true, fullPages: 2, reducedShare: 0.5 } }).map((p) => p.xp)).toEqual([10, 10, 5])
  })
})

describe('gold seals', () => {
  const day = D0
  const page = (_slot: string) => ({ page: 0, date: day })
  const sealAll = (slots: string[], paused: string[] = []) => {
    let r: RankRecord = emptyRank()
    for (const s of paused) {
      const p = pauseSlotUntil(r, s, addDays(day, -1), addDays(day, 3))
      if (p.ok) r = p.record
    }
    const runs = slots.map((s) => run(s, []))
    let gold = null
    slots.forEach((s, i) => {
      runs[i] = run(s, [page(s)])
      const out = recordCompletions(r, runs, at(day, 9 + i), utcDay)
      r = out.record
      gold = out.gold ?? gold
    })
    return { r, gold: gold as RankRecord['golds'][number] | null }
  }
  it('one active campaign never makes a gold day', () => {
    expect(sealAll(['a']).gold).toBeNull()
  })
  it.each([
    [2, 10],
    [5, 25],
    [7, 30],
  ])('%i active campaigns all sealed: gold, %i XP (capped at 6)', (n, xp) => {
    const { r, gold } = sealAll(Array.from({ length: n }, (_, i) => `c${i}`))
    expect(gold!.campaigns).toBe(n)
    expect(goldXp(gold!)).toBe(xp)
    expect(daySeal(r, day)).toEqual({ kind: 'gold', design: 'classic', campaigns: n })
  })
  it('gold is paid once, when the last active campaign is sealed', () => {
    let r = emptyRank()
    const runs = [run('a', []), run('b', [])]
    runs[0] = run('a', [page('a')])
    const first = recordCompletions(r, runs, at(day, 9), utcDay)
    expect(first.gold).toBeNull()
    r = first.record
    runs[1] = run('b', [page('b')])
    const second = recordCompletions(r, runs, at(day, 10), utcDay)
    expect(second.gold).toEqual({ day, campaigns: 2, at: at(day, 10) })
    expect(recordCompletions(second.record, runs, at(day, 11), utcDay).gold).toBeNull()
  })
  it('a paused campaign is not active, so the others can still go gold', () => {
    const { gold, r } = sealAll(['a', 'b', 'c'].slice(0, 2), [])
    expect(gold!.campaigns).toBe(2)
    let p = emptyRank()
    const paused = pauseSlotUntil(p, 'z', addDays(day, -1), addDays(day, 2))
    expect(paused.ok).toBe(true)
    if (paused.ok) p = paused.record
    const runs = [run('a', [page('a')]), run('b', [page('b')]), run('z', [])]
    expect(activeOn(p, runs, day).map((x) => x.slot)).toEqual(['a', 'b'])
    expect(r.golds).toHaveLength(1)
  })
  it('a late page never counts toward gold', () => {
    let r = emptyRank()
    const runs = [run('a', [{ page: 0, date: day }]), run('b', [{ page: 0, date: addDays(day, -2) }])]
    const out = recordCompletions(r, runs, at(day), utcDay)
    expect(out.gold).toBeNull()
    r = out.record
    expect(daySeal(r, day)).toEqual({ kind: 'sealed', campaigns: ['a'] })
  })
})

describe('the curve', () => {
  it('matches the agreed thresholds', () => {
    expect([2, 3, 5, 7, 10, 15, 20, 25].map((n) => xpForLevel(n))).toEqual([104, 217, 544, 996, 1893, 3927, 6591, 9849])
  })
  it.each([2, 3, 5, 7, 10, 15, 20, 25])('rank %i: just under and just over its threshold', (n) => {
    expect(levelFromXp(xpForLevel(n) - 1)).toBe(n - 1)
    expect(levelFromXp(xpForLevel(n))).toBe(n)
    expect(levelFromXp(xpForLevel(n) + 1)).toBe(n)
  })
  it('starts at rank 1', () => {
    expect(levelFromXp(0)).toBe(1)
  })
  it('every rank unlocks something', () => {
    for (let n = 1; n <= 60; n++) expect(unlocksAt(n).length, `rank ${n}`).toBeGreaterThan(0)
  })
  it('titles follow the rank', () => {
    expect(titleFor(1)).toBe('Newcomer')
    expect(titleFor(7)).toBe('Pathfinder')
    expect(titleFor(9)).toBe('Pathfinder')
  })
})

describe('recompute stability', () => {
  it('retuning the curve never removes unlocks or lowers the rank shown', () => {
    const pages = sealedRun('a', addDays(D0, 60), 60)
    let r = rec([])
    r = recordCompletions(r, [run('a', pages.map((p) => ({ page: p.page, date: p.date })))], at(D0), utcDay).record
    const reached = r.high
    expect(reached.rank).toBeGreaterThan(1)
    const harder = { curveCoefficient: 300 }
    expect(levelFromXp(totalXp(r, harder), harder)).toBeLessThan(reached.rank)
    expect(rankStatus(r, harder).rank).toBe(reached.rank)
    // A new completion under the harder curve keeps every earlier unlock.
    const next = recordCompletions(r, [run('a', [...pages.map((p) => ({ page: p.page, date: p.date })), { page: 99, date: D0 }])], at(D0), utcDay, harder).record
    for (const id of reached.unlocks) expect(next.high.unlocks).toContain(id)
  })
})

describe('back-levelling existing players', () => {
  it('the first record back-levels at the flat multiplier, with no seals, and owes a welcome', () => {
    const runs = [run('a', Array.from({ length: 20 }, (_, i) => ({ page: i, date: addDays(D0, i) })))]
    const out = recordCompletions(undefined, runs, at(addDays(D0, 30)), utcDay)
    expect(out.pages).toEqual([])
    expect(out.ranksGained).toEqual([])
    expect(totalXp(out.record)).toBe(20 * 12)
    expect(out.record.completions.every((c) => !isSealed(c))).toBe(true)
    expect(out.record.high.rank).toBe(levelFromXp(240))
    expect(out.record.high.unlocks).toContain('seal-laurel')
    expect(welcomeOwed(out.record)).toBe(true)
    expect(daySeal(out.record, D0)).toEqual({ kind: 'late' })
  })
  it('a brand-new player is not owed a welcome', () => {
    expect(welcomeOwed(recordCompletions(undefined, [], 0, utcDay).record)).toBe(false)
  })
})

describe('pauses', () => {
  const today = D0
  it('start at the next midnight and are never retroactive', () => {
    const p = pauseUntil(emptyRank(), today, addDays(today, 3))
    expect(p.ok && p.record.pauses).toEqual([{ from: addDays(today, 1), until: addDays(today, 3) }])
    expect(pauseUntil(emptyRank(), today, today).ok).toBe(false)
  })
  it('last at most 14 days', () => {
    expect(pauseUntil(emptyRank(), today, addDays(today, 14)).ok).toBe(true)
    expect(pauseUntil(emptyRank(), today, addDays(today, 15)).ok).toBe(false)
  })
  it('ending one keeps today paused but frees tomorrow', () => {
    const p = pauseUntil(emptyRank(), today, addDays(today, 5))
    if (!p.ok) throw new Error()
    const later = addDays(today, 2)
    expect(endPause(p.record, later).pauses).toEqual([{ from: addDays(today, 1), until: later }])
    expect(endPause(p.record, today).pauses).toEqual([])
  })
})

describe('read-outs', () => {
  it('the nudge counts the window and says whether today is sealed', () => {
    const today = addDays(D0, 10)
    const r = rec(sealedRun('a', today, 6))
    expect(windowNudge(r, today)).toEqual({ sealed: 6, of: 7, todaySealed: false })
    expect(sealedDaysInWindow(r, today)).toBe(6)
  })
  it('best window', () => {
    expect(bestWindow(rec(sealedRun('a', addDays(D0, 20), 10)))).toBe(7)
  })
  it('stickers: finishing, gold weeks, full weeks', () => {
    const r = rec(sealedRun('a', addDays(D0, 7), 7), { golds: [0, 1, 2].map((i) => ({ day: addDays(D0, i), campaigns: 2, at: 0 })) })
    expect(stickersEarned(r, ['santa'])).toEqual(expect.arrayContaining(['sticker-final-page', 'sticker-finish-santa', 'sticker-gold-week', 'sticker-full-week']))
  })
})

describe('storage and sync', () => {
  it('sanitize drops junk and keeps good records', () => {
    expect(sanitizeRank(undefined)).toBeUndefined()
    const r = sanitizeRank({ completions: [{ slot: 'a', campaignId: 'a', page: 0, date: D0, end: D0, at: at(D0), day: D0 }, { slot: 1 }], card: { stickers: Array(20).fill({ id: 'x' }) } })!
    expect(r.completions).toHaveLength(1)
    expect(r.card.stickers).toHaveLength(RANK_CONFIG.stickerCap)
  })
  it('merge unites completions, keeps the earliest real one, and never shrinks unlocks', () => {
    const a = rec([done('a', 0, D0, at(D0, 15))], { high: { rank: 3, unlocks: ['x'] } })
    const b = rec([done('a', 0, D0, at(D0, 9)), done('b', 0, D0, null)], { high: { rank: 5, unlocks: ['y'] } })
    const m = mergeRank(a, b)!
    expect(m.completions).toHaveLength(2)
    expect(m.completions.find((c) => c.slot === 'a')!.at).toBe(at(D0, 9))
    expect(m.high).toEqual({ rank: 5, unlocks: ['x', 'y'] })
    expect(mergeRank(undefined, b)).toBe(b)
  })
  it('a welcome seen on either device is not shown again', () => {
    const owed = rec([], { migrated: true, welcomed: false })
    const seen = rec([], { migrated: true, welcomed: true })
    expect(welcomeOwed(mergeRank(owed, seen))).toBe(false)
    expect(welcomeOwed(mergeRank(owed, emptyRank()))).toBe(true)
  })
})
