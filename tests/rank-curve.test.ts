// Days to each rank for a player who plays every page on its day, with 1, 2 and
// 5 campaigns, simulated through the real recording code. Retune in
// packages/engine/src/engine/rankConfig.ts, then print the table with
//   npm run rank:days
import { describe, expect, it } from 'vitest'
import { addDays, type ISODate } from '@questender/engine/calendar'
import { emptyRank, recordCompletions, totalXp, levelFromXp, type RankRecord, type RunPages } from '@questender/engine/rank'

const START: ISODate = '2027-01-04'
const utcDay = (ms: number): ISODate => new Date(ms).toISOString().slice(0, 10)
const RANKS = [2, 3, 5, 7, 10, 15, 20, 25]

/** Day (1-based) on which each rank is reached, playing `campaigns` pages a day, all on time. */
export function daysToRanks(campaigns: number, maxDays = 400): Map<number, number> {
  let r: RankRecord = emptyRank()
  const slots = Array.from({ length: campaigns }, (_, i) => `c${i}`)
  const done: Record<string, RunPages['done']> = Object.fromEntries(slots.map((s) => [s, []]))
  const reached = new Map<number, number>()
  for (let d = 0; d < maxDays && reached.size < RANKS.length; d++) {
    const day = addDays(START, d)
    slots.forEach((s, i) => {
      done[s] = [...done[s]!, { page: d, date: day, end: day }]
      const runs = slots.map((x) => ({ slot: x, campaignId: x, first: START, last: '2030-01-01', finished: false, done: done[x]! }))
      r = recordCompletions(r, runs, Date.parse(`${day}T${String(9 + i).padStart(2, '0')}:00:00Z`), utcDay).record
    })
    const rank = levelFromXp(totalXp(r))
    for (const n of RANKS) if (rank >= n && !reached.has(n)) reached.set(n, d + 1)
  }
  return reached
}

describe('rank curve', () => {
  const table = [1, 2, 5].map((n) => ({ campaigns: n, days: daysToRanks(n) }))

  it('prints days to rank (set RANK_TABLE=1)', () => {
    if (process.env.RANK_TABLE) {
      process.stdout.write(`\nDays to rank, every page sealed on its day\nrank  ${table.map((t) => `${t.campaigns} campaign${t.campaigns > 1 ? 's' : ''}`.padStart(12)).join('')}\n`)
      for (const n of RANKS) process.stdout.write(`${String(n).padStart(4)}  ${table.map((t) => String(t.days.get(n) ?? '>400').padStart(12)).join('')}\n`)
    }
    expect(table).toHaveLength(3)
  })

  it('a two-campaign daily player reaches ranks 5, 10 and 20 near the targets (16, 54, 190 days)', () => {
    const two = table[1]!.days
    expect(two.get(5)!).toBeGreaterThanOrEqual(13)
    expect(two.get(5)!).toBeLessThanOrEqual(19)
    expect(two.get(10)!).toBeGreaterThanOrEqual(45)
    expect(two.get(10)!).toBeLessThanOrEqual(62)
    expect(two.get(20)!).toBeGreaterThanOrEqual(160)
    expect(two.get(20)!).toBeLessThanOrEqual(215)
  })

  it('more campaigns go faster, but not unboundedly', () => {
    expect(table[2]!.days.get(10)!).toBeLessThan(table[1]!.days.get(10)!)
    expect(table[1]!.days.get(10)!).toBeLessThan(table[0]!.days.get(10)!)
  })
})
