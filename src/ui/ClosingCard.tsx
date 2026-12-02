import { useEffect } from 'react'
import { addDays, formatLong, type ISODate } from '@questender/engine/calendar'
import { movesOn, SHELF_GRACE_DAYS } from '@questender/engine/shelf'
import type { Action } from '@questender/engine/state'
import type { GameState, ShelvedWhy } from '@questender/engine/types'

/**
 * The last page's closing card. Showing it starts the week before the run moves
 * to the Bookshelf by itself, so a run is never moved without being seen first.
 */
export function ClosingCard({ state, title, tutorial, today, dispatch, onShelve, onNew }: { state: GameState; title: string; tutorial: boolean; today: ISODate; dispatch: (a: Action) => void; onShelve?: (why: ShelvedWhy) => void; onNew?: () => void }) {
  const seen = !!state.closingSeen
  useEffect(() => {
    if (!seen) dispatch({ type: 'SEE_CLOSING', date: today })
  }, [seen, dispatch, today])
  const moves = movesOn(state) ?? addDays(today, SHELF_GRACE_DAYS)
  if (tutorial)
    return (
      <article className="day notice closing-card" aria-labelledby="closing-h">
        <h2 id="closing-h">Congratulations</h2>
        <p className="narrative">
          That was every kind of page the Calendar has. Tack tips an imaginary hat: “Now go and choose a real story.”
        </p>
        {/* The practice week goes to the Bookshelf as you leave, so it never takes a desk space. */}
        <button className="primary big" onClick={() => (onShelve?.('finished'), onNew?.())}>
          Choose your first campaign
        </button>
        <p className="muted small">The practice week moves to your Bookshelf. You can replay it from New campaign.</p>
      </article>
    )
  return (
    <article className="day notice closing-card" aria-labelledby="closing-h">
      <h2 id="closing-h">Your tale is done</h2>
      <p className="narrative">
        {state.hero!.name}’s story in {title} is complete. Look back through the Journal whenever you like.
      </p>
      {onShelve && (
        <button className="primary" onClick={() => onShelve('finished')}>
          Put it on the shelf
        </button>
      )}
      <p className="muted small">If you leave it, it moves to your Bookshelf by itself on {formatLong(moves)}. Nothing is lost, and you can read it there.</p>
    </article>
  )
}
