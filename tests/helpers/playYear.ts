// Plays a campaign with the real reducer (always the first option) for save tests and the size spike.
import type { GameState } from '@questender/engine/types'
import { playRun, YEAR_START } from './play'

export function playYear(campaignId: string, seed: number, stopAtPage = Infinity): GameState {
  return playRun(campaignId, { seed, startDate: YEAR_START, stopAtPage, today: '2030-01-01' })
}
