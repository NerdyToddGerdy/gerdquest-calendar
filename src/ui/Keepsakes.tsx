// A run's keepsakes, shared by Open stories and the Bookshelf's book card.
import type { CSSProperties } from 'react'
import { formatShort } from '@questender/engine/calendar'
import { earnedOn, rewardTheme } from '@questender/engine/rewards'
import { playedDates } from '@questender/engine/state'
import type { Credit, GameState } from '@questender/engine/types'
import { Credits } from './Credits'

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
 * The book's front cover: it swings open on its spine to the left when the book
 * is opened, and stays there. Its inside is the title page, set like a real
 * book's: the title, who wrote it and who drew it, and the year. Decorative:
 * the dialog's own heading names the book.
 */
export function BookLid({ title, color, credits, year }: { title: string; color: string; credits?: Credit[]; year?: string }) {
  return (
    <span className="book-lid" aria-hidden="true" style={{ ['--camp' as string]: color } as CSSProperties}>
      <span className="book-lid-title">{title}</span>
      <span className="title-page">
        <span className="title-page-title">{title}</span>
        <span className="title-page-rule" />
        <Credits credits={credits} className="title-page-credits" />
        <span className="title-page-imprint">
          GerdQuest Calendar
          {year && <span>{year}</span>}
        </span>
      </span>
    </span>
  )
}
