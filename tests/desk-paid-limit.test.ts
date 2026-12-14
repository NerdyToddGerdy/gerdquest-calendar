// The desk's year-round spaces: free campaigns may fill 3 of them, and paid
// ones (released page by page by the server, #3) can use the rest, up to 5.
// In a file of its own, because marking a campaign paid lasts for the module.
import { describe, expect, it } from 'vitest'
import { addDays } from '@questender/engine/calendar'
import { registerReleaseLoader } from '@questender/engine/campaign'
import { deskFull } from '@questender/engine/shelf'
import { initialState, reduce } from '@questender/engine/state'
import type { GameState } from '@questender/engine/types'

const start = (campaignId: string, startDate: string): GameState => reduce(initialState(), { type: 'NEW_GAME', seed: 1, campaignId, startDate })
const free = (n: number) => Array.from({ length: n }, (_, i) => start('brightwatch', addDays('2026-01-05', i * 7)))
registerReleaseLoader('emberroad', async () => ({}))
const paid = (n: number) => Array.from({ length: n }, (_, i) => start('emberroad', addDays('2026-02-02', i * 7)))

describe('paid year-round campaigns and the free three', () => {
  it('a 4th free campaign is refused, but a paid one still fits', () => {
    const desk = [...free(3), ...paid(1)]
    expect(deskFull('brightwatch', desk)!.max).toBe(3)
    expect(deskFull('emberroad', desk)).toBeNull()
  })

  it('paid ones fill the desk up to 5 in all', () => {
    const full = deskFull('emberroad', [...free(3), ...paid(2)])!
    expect(full.message).toBe('Your desk is full: 5 of 5 campaigns. Put one on the Bookshelf to start another.')
    expect(full.candidates).toHaveLength(5)
  })

  it('paid runs never count towards the free three', () => {
    expect(deskFull('brightwatch', [...free(2), ...paid(2)])).toBeNull()
    expect(deskFull('brightwatch', [...free(3), ...paid(2)])!.candidates.every((s) => s.campaignId === 'brightwatch')).toBe(true)
  })
})
