// Rank inside the desk's progress record: saved, sanitized, merged across
// devices, and its unlocks folded into the existing keepsake lists.
import { describe, expect, it } from 'vitest'
import { emptyProgress, mergeProgress, sanitizeProgress, syncProgress } from '@questender/engine/progress'
import { emptyRank, type RankRecord } from '@questender/engine/rank'
import { cosmeticDef, rimLook } from '@questender/engine/tokens'
import { DESK_STYLES } from '@questender/engine/rewards'

const TODAY = '2027-01-10'
const ranked = (unlocks: string[], rank = 15): RankRecord => ({ ...emptyRank(), high: { rank, unlocks } })

describe('rank in progress', () => {
  it('a record without rank stays without it (back-levelling happens on first settle)', () => {
    expect(sanitizeProgress(emptyProgress()).rank).toBeUndefined()
  })
  it('survives a save round trip', () => {
    const p = { ...emptyProgress(), rank: ranked(['seal-laurel']) }
    expect(sanitizeProgress(JSON.parse(JSON.stringify(p))).rank).toEqual(p.rank)
  })
  it('merges across devices, never shrinking unlocks', () => {
    const a = { ...emptyProgress(), rank: ranked(['seal-laurel'], 2) }
    const b = { ...emptyProgress(), rank: ranked(['rank-ribbon-rim'], 3) }
    expect(mergeProgress(a, b).rank!.high).toEqual({ rank: 3, unlocks: ['rank-ribbon-rim', 'seal-laurel'] })
    expect(mergeProgress(emptyProgress(), b).rank).toEqual(b.rank)
  })
  it('rank rims, tokens and looks join the keepsake lists once unlocked', () => {
    const p = syncProgress({ ...emptyProgress(), rank: ranked(['rank-ribbon-rim', 'rank-lantern-token', 'rank-vellum']) }, [], TODAY)
    expect(p.borders.map((b) => b.id)).toContain('rank-ribbon-rim')
    expect(p.avatars.map((b) => b.id)).toContain('rank-lantern-token')
    expect(p.looks.map((b) => b.id)).toContain('rank-vellum')
  })
  it('locked rank keepsakes read "Reach rank N"', () => {
    expect(cosmeticDef('rank-lantern-token')!.hint).toBe('Reach rank 7.')
    expect(cosmeticDef('rank-keeper-rim')!.hint).toBe('Reach rank 25.')
    expect(DESK_STYLES.find((s) => s.id === 'rank-vellum')!.hint).toBe('Reach rank 15.')
  })
  it('every rank rim has a look, including the rare ones past 25', () => {
    expect(rimLook('rank-ribbon-rim')).toBeDefined()
    expect(rimLook('rank-30-rim')!.name).toBe('Rank 30 rim')
  })
})
