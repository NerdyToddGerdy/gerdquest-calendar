// The paused marker on a campaign's tab. Its own small module so the desk
// doesn't load the pause controls until they're opened.
import { isSlotPaused } from '@questender/engine/rank'
import { useRank } from '../../rank/RankContext'

/** A quiet marker for a paused campaign's tab; nothing when it isn't paused. */
export function PausedMark({ slot }: { slot: string }) {
  const rank = useRank()
  if (!rank || !isSlotPaused(rank.record, slot, rank.today)) return null
  return (
    <span className="tab-paused" title="Paused">
      <span aria-hidden="true">⏸</span>
      <span className="sr-only">Paused</span>
    </span>
  )
}
