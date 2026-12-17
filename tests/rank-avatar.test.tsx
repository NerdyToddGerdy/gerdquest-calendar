// Avatar rank screens: the XP ring, Keepsakes rows, rank-up reveal and welcome.
// No DOM library here, so these render to static markup and check what shows.
import { renderToStaticMarkup } from 'react-dom/server'
import { prerender } from 'react-dom/static'
import { describe, expect, it } from 'vitest'
import { emptyRank, rankStatus, type RankRecord } from '@questender/engine/rank'
import { RankContext, type RankApi, type RankEvent } from '../src/rank/RankContext'
import { RankKeepsakes } from '../src/ui/rank/RankKeepsakes'
import { RankOverlays } from '../src/ui/rank/RankOverlays'
import { RankedToken } from '../src/ui/rank/RankRing'
import { rankLabel, unlocksOfRanks } from '../src/ui/rank/rankHelpers'
import { Token } from '../src/ui/Token'

const status = (progress: number, rank = 7) => ({ xp: 100 + progress * 100, rank, floor: 100, next: 200, progress })

function api(record: RankRecord, events: RankEvent[] = []): RankApi {
  const noop = () => {}
  return {
    record,
    status: rankStatus(record),
    today: '2026-12-17',
    events,
    dismiss: noop,
    setGoldSealDesign: noop,
    setFrame: noop,
    markWelcomed: noop,
    pauseUntil: () => null,
    endPause: noop,
    pauseSlot: () => null,
    endSlotPause: noop,
    saveCard: noop,
    shareOpen: false,
    openShare: noop,
    closeShare: noop,
  }
}
const withRank = (a: RankApi, el: React.ReactNode) => renderToStaticMarkup(<RankContext.Provider value={a}>{el}</RankContext.Provider>)
/** Static markup once lazy screens have loaded (the overlays load the reveal and welcome on demand). */
async function settled(a: RankApi, el: React.ReactNode): Promise<string> {
  const { prelude } = await prerender(<RankContext.Provider value={a}>{el}</RankContext.Provider>)
  return (await new Response(prelude).text()).replace(/<!--.*?-->|<template[^>]*><\/template>/g, '')
}
const at = (rank: number, unlocks: string[] = []): RankRecord => ({ ...emptyRank(), high: { rank, unlocks } })

describe('rank ring', () => {
  it('labels the rank and the XP to the next one', () => {
    expect(rankLabel(status(0.6))).toBe('Rank 7, 40 XP to rank 8')
  })
  it('fills the ring by progress and shows the rank number', () => {
    const html = renderToStaticMarkup(<RankedToken avatar="plain" border="plain" frame={null} status={status(0.4)} size={40} />)
    expect(html).toContain('stroke-dasharray="40.0 100"')
    expect(html).toContain('>7<')
  })
  it('draws a frame around the token only when one is worn', () => {
    expect(renderToStaticMarkup(<Token avatar="plain" border="plain" frame="frame-gold" />)).toContain('data-frame="frame-gold"')
    expect(renderToStaticMarkup(<Token avatar="plain" border="plain" />)).not.toContain('data-frame')
  })
})

describe('Keepsakes rank section', () => {
  it('shows earned unlocks and locks the rest as ??? Reach rank N', () => {
    const html = withRank(api(at(5, ['frame-bronze', 'seal-laurel'])), <RankKeepsakes wearer={{}} />)
    expect(html).toContain('Bronze frame')
    expect(html).toContain('Equip')
    expect(html).toContain('Reach rank 7.')
    expect(html).toContain('???')
    expect(html).not.toContain('Lantern token')
  })
  it('marks the worn frame and offers to remove it', () => {
    const html = withRank(api({ ...at(5, ['frame-bronze']), frame: 'frame-bronze' }), <RankKeepsakes wearer={{}} />)
    expect(html).toContain('Equipped')
    expect(html).toContain('Remove frame')
  })
  it('offers token equip only when the screen can change the token', () => {
    const rec = at(7, ['rank-lantern-token'])
    expect(withRank(api(rec), <RankKeepsakes wearer={{}} />)).not.toContain('Equip: Lantern token')
    const w = { token: { avatar: 'plain', border: 'plain' }, onToken: () => {} }
    expect(withRank(api(rec), <RankKeepsakes wearer={w} />)).toContain('Equip: Lantern token')
  })
})

describe('rank-up reveal and welcome', () => {
  const up: RankEvent = { id: 'rank-6-7', kind: 'rankUp', ranks: [6, 7] }
  it('collects the unlocks of every new rank', () => {
    expect(unlocksOfRanks([6, 7]).map((u) => u.id)).toEqual(['sticker-inkpot', 'rank-lantern-token', 'title-pathfinder'])
  })
  it('shows the highest rank and its title', async () => {
    const html = await settled(api(at(7, ['rank-lantern-token']), [up]), <RankOverlays />)
    expect(html).toContain('aria-label="Rank 7"')
    expect(html).toContain('Pathfinder')
    expect(html).toContain('Lantern token')
  })
  it('shows nothing without a rank-up', async () => {
    expect(await settled(api(at(7)), <RankOverlays />)).toBe('')
  })
  it('shows the welcome instead of a reveal, until it is marked welcomed', async () => {
    const owed = { ...at(7, ['rank-lantern-token']), migrated: true, welcomed: false }
    const html = await settled(api(owed, [up]), <RankOverlays />)
    expect(html).toContain('Welcome to Rank')
    expect(html).toContain('Every page you have already finished counted')
    expect(html).not.toContain('aria-label="Rank 7"')
    expect(await settled(api({ ...owed, welcomed: true }), <RankOverlays />)).toBe('')
  })
})
