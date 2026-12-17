import { addDays, type ISODate } from '@questender/engine/calendar'
import type { Pause } from '@questender/engine/rank'
import { RANK_CONFIG } from '@questender/engine/rankConfig'
import type { RankApi } from '../../rank/RankContext'

/** The days a pause may end on: tomorrow up to maxPauseDays later. */
export function pauseBounds(today: ISODate): { min: ISODate; max: ISODate } {
  const min = addDays(today, 1)
  return { min, max: addDays(min, RANK_CONFIG.maxPauseDays - 1) }
}

/** The pause covering `slot` today or later (running or planned), if any. */
export function slotPauseFor(api: Pick<RankApi, 'record' | 'today'>, slot: string): Pause | null {
  return api.record.slotPauses.find((p) => p.slot === slot && p.until >= api.today) ?? null
}

/** Ask for a pause (account-wide, or one campaign); returns the engine's error to show, or null. */
export function requestPause(api: Pick<RankApi, 'pauseUntil' | 'pauseSlot'>, until: ISODate, slot?: string): string | null {
  if (!until) return 'Pick the last day of the pause.'
  return slot ? api.pauseSlot(slot, until) : api.pauseUntil(until)
}
