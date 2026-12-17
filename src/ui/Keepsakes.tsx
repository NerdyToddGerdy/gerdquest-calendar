// A run's keepsakes, shared by Open stories and the Bookshelf's book card.
import type { CSSProperties } from 'react'
import { formatShort } from '@questender/engine/calendar'
import { earnedOn, rewardTheme } from '@questender/engine/rewards'
import { playedDates } from '@questender/engine/state'
import type { Credit, GameState } from '@questender/engine/types'
import { Credits } from './Credits'
import { MoreToFind } from './MoreToFind'

/** A run's keepsakes, earned (with the day) and still locked. */
export function KeepsakeList({ state }: { state: GameState }) {
  const days = playedDates(state)
  const theme = rewardTheme(state.campaignId)
  if (theme.keepsakes.length === 0) return <p className="muted small">This story has no keepsakes.</p>
  // Earned keepsakes, then the next one to earn; the rest fold into one row.
  const next = theme.keepsakes.findIndex((k) => days.length < k.days)
  const item = (k: (typeof theme.keepsakes)[number], i: number, unfolded = false) => {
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
      <li key={k.id} className={unfolded ? 'keepsake locked unfolded' : 'keepsake locked'} style={order}>
        <strong aria-label="Not yet earned">???</strong>
        <p>Play {k.days} days in this campaign.</p>
      </li>
    )
  }
  const shown = next < 0 ? theme.keepsakes : theme.keepsakes.slice(0, next + 1)
  const later = next < 0 ? [] : theme.keepsakes.slice(next + 1)
  return (
    <ul className="keepsake-list">
      {shown.map((k, i) => item(k, i))}
      <MoreToFind count={later.length} className="keepsake locked">
        {later.map((k, j) => item(k, j, true))}
      </MoreToFind>
    </ul>
  )
}

/**
 * The book's front cover: it swings open on its spine to the left when the book
 * is opened, and stays there. Its inside is the title page, set like a real
 * book's: the title, who wrote it and who drew it, and the year. Decorative:
 * the dialog's own heading names the book.
 */
interface TitleProps {
  title: string
  credits?: Credit[]
  year?: string
}

/** A book's title page: title, credits and imprint, centred as in a printed book. */
export function TitlePage({ title, credits, year, className }: TitleProps & { className: string }) {
  return (
    <span className={className}>
      <span className="title-page-title">{title}</span>
      <span className="title-page-rule" />
      <Credits credits={credits} className="title-page-credits" />
      <span className="title-page-imprint">
        GerdQuest Calendar
        {year && <span>{year}</span>}
      </span>
    </span>
  )
}

/** The cover of an opening book; the inside of the cover is its title page. */
export function BookLid({ title, color, credits, year }: TitleProps & { color: string }) {
  return (
    <span className="book-lid" aria-hidden="true" style={{ ['--camp' as string]: color } as CSSProperties}>
      <span className="book-lid-title">{title}</span>
      <TitlePage className="title-page" title={title} credits={credits} year={year} />
    </span>
  )
}

/**
 * On a phone there's no room for the open cover beside the pages, so the
 * cover turns away and the title page leads the book instead (CSS shows it
 * only there).
 */
export function TitleLeaf(p: TitleProps) {
  return <TitlePage className="title-leaf" {...p} />
}
