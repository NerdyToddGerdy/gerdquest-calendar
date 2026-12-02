// The Bookshelf's browsing helpers (issue #148). Kept apart from shelf.ts, which
// the first page load needs, so they ship only with the lazy Bookshelf screen.
import type { ISODate } from './calendar'
import { bookStatus } from './shelf'
import type { GameState } from './types'

/**
 * How far a run got, for the spine: the page it reached out of the campaign's pages
 * (for a campaign still being written, the pages written so far: that is every page
 * the campaign holds). A finished run is always 100%; no run reads 0%.
 */
export function bookCompletion(s: GameState, today: ISODate): { page: number; pages: number; percent: number } {
  const { page, pages } = bookStatus(s, today)
  const percent = s.finished || pages <= 0 ? 100 : Math.min(100, Math.max(1, Math.round((page / pages) * 100)))
  return { page, pages, percent }
}

/** Books in shelf order: most recently shelved first (ties keep their given order). */
export function shelfOrder<T extends { state: GameState }>(books: T[]): T[] {
  return books
    .map((b, i) => ({ b, i }))
    .sort((x, y) => (y.b.state.shelved?.on ?? '').localeCompare(x.b.state.shelved?.on ?? '') || x.i - y.i)
    .map((x) => x.b)
}
