// A run's keepsakes, shared by Open stories and the Bookshelf's book card.
import { useState, type CSSProperties } from 'react'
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
      {theme.keepsakes.map((k, i) => {
        const on = days.length >= k.days ? earnedOn(days, k.days) : null
        // --i staggers them settling onto the page as the book opens.
        const order = { ['--i' as string]: i } as CSSProperties
        return on ? (
          <li key={k.id} className="keepsake earned" style={order}>
            <strong>{k.name}</strong>
            <p>{k.text}</p>
            <small className="muted">
              {k.perk ? 'Once a week: one free reroll of a d20. ' : ''}Earned {formatShort(on)}
            </small>
          </li>
        ) : (
          <li key={k.id} className="keepsake locked" style={order}>
            <strong aria-label="Not yet earned">???</strong>
            <p>Play {k.days} days in this campaign.</p>
          </li>
        )
      })}
    </ul>
  )
}


/**
 * The book's front cover, swinging open on its spine the first time the book
 * is opened, to show the pages (and keepsakes) underneath. Decorative; once it
 * has opened it is gone, so coming back from the journal doesn't replay it.
 */
export function BookLid({ title, color }: { title: string; color: string }) {
  const [open, setOpen] = useState(false)
  if (open) return null
  return (
    <span className="book-lid" aria-hidden="true" style={{ ['--camp' as string]: color } as CSSProperties} onAnimationEnd={(e) => e.target === e.currentTarget && setOpen(true)}>
      <span className="book-lid-title">{title}</span>
    </span>
  )
}
