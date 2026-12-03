import { describe, expect, it } from 'vitest'
import { listCampaigns } from '@questender/engine/campaign'
import { simulate } from '../packages/engine/src/sim/run'
import { summarize } from '../packages/engine/src/sim/stats'

// Light check that the balance simulator's bot can play every campaign to the
// end. The heavy run is opt-in: `npm run sim` (see docs/balance/REPORT.md).
describe('balance simulator', () => {
  // tests/setup.ts loads every bundled campaign before this runs.
  for (const c of listCampaigns()) {
    it(`${c.id}: the bot finishes the campaign, deterministically`, () => {
      const a = simulate(c.id, 7)
      expect(a.stuckAt).toBeNull()
      expect(a.finished).toBe(true)
      // The bot starts in a year with no February 29, so a leap-day page is not part of its run.
      expect(a.pages).toBe(c.season?.leapDayPage ? c.pageCount : c.pages.length)
      expect(simulate(c.id, 7)).toEqual(a)
      const sm = summarize(c.id, [a])
      expect(sm.runs).toBe(1)
      expect(sm.months.length).toBeGreaterThan(0)
    }, 60_000)
  }
})
