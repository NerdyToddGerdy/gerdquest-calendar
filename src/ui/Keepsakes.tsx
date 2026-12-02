// A run's keepsakes, shared by Open stories and the Bookshelf's book card.
import { formatShort } from '@questender/engine/calendar'
import { earnedOn, rewardTheme } from '@questender/engine/rewards'
import { playedDates } from '@questender/engine/state'
import type { GameState } from '@questender/engine/types'

/** A run's keepsakes, earned (with the day) and still locked. */
export function KeepsakeList({ state }: { state: GameState }) {
  const days = playedDates(state)
  const theme = rewardTheme(state.campaignId)
  if (theme.keepsakes.length === 0) return <p className="muted small">This story has no keepsakes.</p>
  return (
    <ul className="keepsake-list">
      {theme.keepsakes.map((k) => {
        const on = days.length >= k.days ? earnedOn(days, k.days) : null
        return on ? (
          <li key={k.id} className="keepsake earned">
            <strong>{k.name}</strong>
            <p>{k.text}</p>
            <small className="muted">
              {k.perk ? 'Once a week: one free reroll of a d20. ' : ''}Earned {formatShort(on)}
            </small>
          </li>
        ) : (
          <li key={k.id} className="keepsake locked">
            <strong aria-label="Not yet earned">???</strong>
            <p>Play {k.days} days in this campaign.</p>
          </li>
        )
      })}
    </ul>
  )
}

