// What each run looks like to avatar Rank: its completed pages and their dates.
import { campaign, pageDate, pageEndDate, pageTotal } from '@questender/engine/campaign'
import type { RunPages } from '@questender/engine/rank'
import { canAdvance } from '@questender/engine/state'
import type { GameState } from '@questender/engine/types'

export function runPages(slots: { id: string; state: GameState }[]): RunPages[] {
  return slots.flatMap(({ id, state: s }) => {
    if (!s.hero && !s.journal.length) return []
    let c
    try {
      c = campaign(s.campaignId)
    } catch {
      // The campaign's pack isn't loaded: its pages are recorded once it is.
      return []
    }
    const span = (page: number) => ({ page, date: pageDate(c, page, s.startDate), end: pageEndDate(c, page, s.startDate) })
    const done = s.journal.map((j) => span(j.page))
    if (s.hero && !s.finished && canAdvance(s) && !s.journal.some((j) => j.page === s.dayIndex)) done.push(span(s.dayIndex))
    const total = pageTotal(c, s.startDate)
    return [{ slot: id, campaignId: s.campaignId, first: pageDate(c, 0, s.startDate), last: pageEndDate(c, Math.max(0, total - 1), s.startDate), finished: !!s.finished, done }]
  })
}
