// Keepsakes show the locked items within reach and fold the rest into one "more to find" tile.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { emptyProgress } from '@questender/engine/progress'
import { emptyRank, rankStatus, type RankRecord } from '@questender/engine/rank'
import { cosmetics } from '@questender/engine/tokens'
import { RankContext, type RankApi } from '../src/rank/RankContext'
import { nearCosmetic, nextRanks, splitLocked } from '../src/ui/lockedNear'
import { RankKeepsakes } from '../src/ui/rank/RankKeepsakes'
import { TokenChooser } from '../src/ui/Token'
import { KeepsakeList } from '../src/ui/Keepsakes'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { rewardTheme } from '@questender/engine/rewards'
import { newRun } from './helpers/play'

const api = (record: RankRecord): RankApi => {
  const noop = () => {}
  return { record, status: rankStatus(record), today: '2026-12-17', events: [], dismiss: noop, setGoldSealDesign: noop, setFrame: noop, markWelcomed: noop, pauseUntil: () => null, endPause: noop, pauseSlot: () => null, endSlotPause: noop, saveCard: noop, shareOpen: false, openShare: noop, closeShare: noop }
}

describe('what counts as near', () => {
  it('campaign rewards only from campaigns already started', () => {
    expect(nearCosmetic({ campaignId: 'santa' }, ['santa'], 1)).toBe(true)
    expect(nearCosmetic({ campaignId: 'santa' }, ['thaw'], 1)).toBe(false)
  })
  it('desk-wide achievement rewards always', () => {
    expect(nearCosmetic({ campaignId: null, achievement: 'wanderer' }, [], 1)).toBe(true)
  })
  it('rank rewards for the next two ranks that bring one', () => {
    expect(nextRanks(1)).toEqual([2, 3])
    expect(nearCosmetic({ campaignId: null, rank: 3 }, [], 1)).toBe(true)
    expect(nearCosmetic({ campaignId: null, rank: 7 }, [], 1)).toBe(false)
    expect(nearCosmetic({ campaignId: null, rank: 7 }, [], 5)).toBe(true)
  })
  it('splits keeping order', () => {
    expect(splitLocked([1, 2, 3, 4], (n) => n % 2 === 0)).toEqual({ near: [2, 4], far: [1, 3] })
  })
})

describe('Keepsakes folding', () => {
  it('Rank lists the next two ranks and folds the rest', () => {
    const html = renderToStaticMarkup(
      <RankContext.Provider value={api(emptyRank())}>
        <RankKeepsakes wearer={{}} />
      </RankContext.Provider>,
    )
    expect(html).toContain('Reach rank 2.')
    expect(html).toContain('Reach rank 3.')
    expect(html).not.toContain('Reach rank 4.')
    expect(html).toMatch(/\+\d+ more to find/)
  })
  it('tokens and borders hide campaigns not started yet behind one tile', () => {
    const started = { ...emptyProgress(), started: ['brightwatch'] }
    const html = renderToStaticMarkup(<TokenChooser progress={started} onChoose={() => {}} />)
    expect(html).toContain('Play 365 days in The Lamp at Brightwatch.')
    expect(html).not.toContain('The Ember Road')
    const far = cosmetics().filter((c) => c.campaignId && c.campaignId !== 'brightwatch').length
    expect(far).toBeGreaterThan(0)
    expect(html).toMatch(/\+\d+ more to find/)
  })
})

describe('a campaign book’s keepsakes', () => {
  // Any campaign with three or more keepsakes (picked from data, not by name).
  const id = BUNDLED_CATALOG.find((e) => rewardTheme(e.id).keepsakes.length >= 3)!.id
  it('shows only the next one to earn and folds the rest', () => {
    const html = renderToStaticMarkup(<KeepsakeList state={newRun(id)} />)
    const first = rewardTheme(id).keepsakes[0]!
    expect(html).toContain(`Play ${first.days} days in this campaign.`)
    expect(html.match(/class="keepsake locked"/g)).toHaveLength(1)
    expect(html).toContain(`+${rewardTheme(id).keepsakes.length - 1} more to find`)
  })
})
