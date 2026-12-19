// Desk-wide "across campaigns" achievements and the unlocks that come with them.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { allAchievements, newlyEarned, type AchievementContext } from '@questender/engine/achievements'
import { listCatalog } from '@questender/engine/campaign'
import { emptyProgress, mergeProgress, recordAchievements, sanitizeProgress, syncProgress, type Progress } from '@questender/engine/progress'
import { initialState, reduce } from '@questender/engine/state'
import { DESK_STYLES } from '@questender/engine/rewards'
import { COMPASS_TOKEN, SILVER_BORDER, STAR_BORDER, cosmetics, rimLook } from '@questender/engine/tokens'
import type { GameState } from '@questender/engine/types'
import { Token, TokenChooser } from '../src/ui/Token'

const TODAY = '2026-03-18'
const game = (campaignId: string, heroId = 'wren'): GameState =>
  reduce(initialState(), { type: 'NEW_GAME', heroId, seed: 3, campaignId, startDate: '2026-03-11' })
const done = (s: GameState): GameState => ({ ...s, finished: true })
const earned = (states: GameState[], p = emptyProgress()) => {
  const progress = syncProgress(p, states, TODAY)
  const ctx: AchievementContext = { states, progress, today: TODAY }
  return allAchievements().filter((a) => a.check(ctx)).map((a) => a.id)
}
/** Settle like the app: sync, record what's earned, sync again for the unlocks. */
function settle(states: GameState[], p = emptyProgress()) {
  const synced = syncProgress(p, states, TODAY)
  const ids = newlyEarned({ states, progress: synced, today: TODAY })
  return syncProgress(recordAchievements(synced, ids, TODAY), states, TODAY)
}

describe('Wanderer', () => {
  it('needs three different campaigns, not three runs', () => {
    expect(earned([game('brightwatch'), game('brightwatch'), game('emberroad')])).not.toContain('wanderer')
    expect(earned([game('brightwatch'), game('emberroad'), game('halcyon')])).toContain('wanderer')
  })
  it('counts campaigns started over time, even after runs are deleted', () => {
    let p = syncProgress(emptyProgress(), [game('brightwatch'), game('emberroad')], TODAY)
    p = syncProgress(p, [game('halcyon')], TODAY)
    expect(earned([], p)).toContain('wanderer')
  })
  it('unlocks the compass token', () => {
    const p = settle([game('brightwatch'), game('emberroad'), game('halcyon')])
    expect(p.avatars.map((a) => a.id)).toContain(COMPASS_TOKEN)
  })
})

describe('Well travelled', () => {
  it('gives the silver rim at 2 finished campaigns and the star rim at 4', () => {
    const two = settle([done(game('brightwatch')), done(game('emberroad'))])
    expect(two.achievements.map((a) => a.id)).toContain('well-travelled')
    expect(two.borders.map((b) => b.id)).toContain(SILVER_BORDER)
    expect(two.borders.map((b) => b.id)).not.toContain(STAR_BORDER)
    const four = settle(['brightwatch', 'emberroad', 'halcyon', 'starwake'].map((c) => done(game(c))))
    expect(four.borders.map((b) => b.id)).toContain(STAR_BORDER)
    expect(rimLook(SILVER_BORDER)).toBeDefined()
    expect(rimLook(STAR_BORDER)).toBeDefined()
  })
  it('counts different campaigns, and remembers a finished run that was deleted', () => {
    expect(earned([done(game('brightwatch')), done(game('brightwatch'))])).not.toContain('well-travelled')
    let p = syncProgress(emptyProgress(), [done(game('brightwatch'))], TODAY)
    p = syncProgress(p, [done(game('emberroad'))], TODAY)
    expect(earned([], p)).toContain('well-travelled')
  })
  it('Every road needs every catalogued campaign', () => {
    const all = listCatalog().map((e) => done(game(e.id)))
    expect(earned(all.slice(1))).not.toContain('every-road')
    expect(earned(all)).toContain('every-road')
  })
})

describe('Many hands', () => {
  it('needs ten different heroes', () => {
    const p = { ...emptyProgress(), avatars: Array.from({ length: 10 }, (_, i) => ({ id: `hero${i}`, date: TODAY })) }
    expect(earned([], { ...p, avatars: p.avatars.slice(1) })).not.toContain('many-hands')
    expect(earned([], p)).toContain('many-hands')
  })
  it('does not count emblems or desk tokens as heroes', () => {
    const ids = cosmetics().filter((c) => c.category === 'avatar').map((c) => c.id)
    const p = { ...emptyProgress(), avatars: ids.map((id) => ({ id, date: TODAY })) }
    expect(earned([], p)).not.toContain('many-hands')
  })
})

describe('Full circle', () => {
  it('needs a new run of a finished campaign', () => {
    expect(earned([done(game('brightwatch'))])).not.toContain('full-circle')
    expect(earned([done(game('brightwatch')), game('brightwatch')])).toContain('full-circle')
  })
  it('works after the finished run is deleted', () => {
    const p = syncProgress(emptyProgress(), [done(game('brightwatch'))], TODAY)
    expect(earned([game('brightwatch')], p)).toContain('full-circle')
  })
  it('earns the worn-map paper for the whole desk', () => {
    const p = settle([done(game('brightwatch')), game('brightwatch')])
    expect(p.looks.map((l) => l.id)).toContain(DESK_STYLES[0]!.id)
  })
})

describe('records', () => {
  it('older records without the new fields still load, sync and merge', () => {
    const old: Partial<Progress> = { ...emptyProgress() }
    delete old.started
    delete old.finished
    const p = sanitizeProgress(old)
    expect(p.started).toEqual([])
    expect(syncProgress(p, [], TODAY)).toBe(p)
    expect(mergeProgress({ ...p, started: ['a'], finished: ['a'] }, old as Progress).started).toEqual(['a'])
    expect(mergeProgress({ ...p, started: ['a'] }, { ...p, started: ['b'] }).started).toEqual(['a', 'b'])
  })
  it('keeps days already recorded, even after today (another device with a later clock), so syncs settle', () => {
    const p = { ...emptyProgress(), days: ['2026-03-17', '2026-04-01'] }
    expect(syncProgress(p, [], TODAY)).toBe(p)
    // Days newly folded in from campaigns still stop at today.
    const played = reduce(initialState(), { type: 'NEW_GAME', heroId: 'wren', seed: 3, campaignId: 'brightwatch', startDate: '2026-03-11' })
    expect(syncProgress(emptyProgress(), [played], '2026-03-10').days).toEqual([])
  })
  it('sanitizes junk', () => {
    expect(sanitizeProgress({ started: ['x', 3, null, ''], finished: 'no' })).toMatchObject({ started: ['x'], finished: [] })
  })
  it('ids are unique', () => {
    const a = allAchievements()
    expect(new Set(a.map((x) => x.id)).size).toBe(a.length)
    const c = cosmetics()
    expect(new Set(c.map((x) => x.id)).size).toBe(c.length)
  })
})

describe('Customize', () => {
  it('shows desk tokens locked with their hint, then earned', () => {
    const locked = renderToStaticMarkup(<TokenChooser progress={emptyProgress()} onChoose={() => {}} />)
    expect(locked).toContain('Start runs in three different campaigns.')
    expect(locked).toContain('Finish two different campaigns.')
    const p = settle([done(game('brightwatch')), done(game('emberroad')), game('halcyon')])
    const open = renderToStaticMarkup(<TokenChooser progress={p} onChoose={() => {}} />)
    expect(open).toContain('Compass token')
    expect(open).toContain('Silver rim')
  })
  it('renders desk tokens', () => {
    expect(renderToStaticMarkup(<Token avatar={COMPASS_TOKEN} border={SILVER_BORDER} />)).toContain('<circle')
  })
})
