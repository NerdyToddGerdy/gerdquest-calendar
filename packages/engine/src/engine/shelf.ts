// The Bookshelf (issue #139): runs that have ended leave the desk's tabs and
// become books. A book keeps its whole save; it is only marked `shelved`.
//
// A run moves to the shelf when
//   - it is finished: the player presses "Put it on the shelf", or a week after
//     its closing card was first shown (SHELF_GRACE_DAYS), never before;
//   - it is seasonal and its window closed unfinished (last page + the season's
//     grace days): it becomes a book that is read-only and comes back next year;
//   - the player sets it aside (year-round runs any time, or to make room).
// The desk holds at most DESK_LIMITS.yearRound year-round and DESK_LIMITS.monthly
// seasonal runs; books count toward neither.
import { addDays, parseISO, type ISODate } from './calendar'
import { campaign, campaignEntry, isServerReleased, pageTotal, seasonWindow } from './campaign'
import { keepsakesEarned } from './rewards'
import type { GameState, ShelvedWhy } from './types'

/** Days a finished run stays on the desk after its closing card was first shown. */
export const SHELF_GRACE_DAYS = 7

/** Most runs the desk's tabs hold: year-round and monthly (seasonal) are separate spaces. */
export const DESK_LIMITS = { yearRound: 5, monthly: 2 } as const
/** Of the year-round spaces, at most this many hold free campaigns; paid ones can use the rest. */
export const FREE_YEAR_ROUND_LIMIT = 3
export type DeskKind = keyof typeof DESK_LIMITS

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const isShelved = (s: GameState): boolean => !!s.shelved

export function deskKind(campaignId: string): DeskKind {
  return campaignEntry(campaignId).season ? 'monthly' : 'yearRound'
}

/** A campaign still being written is never "done" when its pages so far end. */
function stillBeingWritten(s: GameState): boolean {
  const c = campaign(s.campaignId)
  return !!c.chaptersWritten && !!c.chaptersPlanned && c.chaptersWritten < c.chaptersPlanned
}

/** Does this run get a closing card (finished, and the campaign really ends there)? */
export function hasClosingCard(s: GameState): boolean {
  return s.finished && !stillBeingWritten(s)
}

/** The last day of a seasonal run's window (its last page plus the grace days), or null for a year-round run. */
export function seasonEndOf(s: GameState): ISODate | null {
  const e = campaignEntry(s.campaignId)
  if (!e.season) return null
  return seasonWindow({ ...e, season: e.season }, parseISO(s.startDate).year).end
}

/** The day a finished run moves to the shelf by itself (null until its closing card was shown). */
export function movesOn(s: GameState): ISODate | null {
  return hasClosingCard(s) && s.closingSeen ? addDays(s.closingSeen, SHELF_GRACE_DAYS) : null
}

/** Why this run should move to the shelf now, if it should. */
export function shelfDue(s: GameState, today: ISODate): ShelvedWhy | null {
  if (s.shelved || !s.hero) return null
  const moves = movesOn(s)
  if (moves && today >= moves) return 'finished'
  const end = seasonEndOf(s)
  if (end && !s.finished && today > end) return 'seasonEnded'
  return null
}

/** A book that can never be played again: its season closed before it was finished. */
export function isReadOnlyBook(s: GameState, today: ISODate): boolean {
  if (!s.shelved) return false
  if (s.shelved.why === 'seasonEnded') return true
  const end = seasonEndOf(s)
  return !!end && !s.finished && today > end
}

/** "Take it back down" is for finished and year-round runs, and for a season still open. */
export function canTakeDown(s: GameState, today: ISODate): boolean {
  return !!s.shelved && !isReadOnlyBook(s, today)
}

/** "December 1": when a seasonal campaign comes back, or null for a year-round one. */
export function comesBackOn(campaignId: string): string | null {
  const e = campaignEntry(campaignId)
  return e.season ? `${MONTHS[e.season.month - 1]} 1` : null
}

export interface BookStatus {
  kind: 'completed' | 'notInTime' | 'setAside'
  /** Page the run reached, 1-based. */
  page: number
  pages: number
}

export function bookStatus(s: GameState, today: ISODate): BookStatus {
  const pages = pageTotal(campaign(s.campaignId), s.startDate)
  const page = Math.min(s.dayIndex + 1, pages)
  if (s.finished) return { kind: 'completed', page: pages, pages }
  return { kind: isReadOnlyBook(s, today) ? 'notInTime' : 'setAside', page, pages }
}

export interface BookFacts {
  daysPlayed: number
  keepsakes: number
  /** Desk-wide achievements earned while this run was open (between its start and its last played day). */
  achievements: number
  /** The last chapter mark the run reached (its ending, where the campaign records one). */
  ending: { name: string; text: string } | null
  /** The last day a page was played. */
  lastPlayed: ISODate
}

/** What a book's card shows, from the run and the desk's achievement record. */
export function bookFacts(s: GameState, earned: { id: string; date: string }[]): BookFacts {
  const days = [...new Set(s.journal.map((j) => j.date))].sort()
  const lastPlayed = days.length ? days[days.length - 1] : s.startDate
  const defs = campaign(s.campaignId).legacy ?? []
  const marks = s.legacy ?? []
  const last = [...marks].reverse().map((m) => defs.find((d) => d.id === m)).find(Boolean)
  return {
    daysPlayed: days.length,
    keepsakes: keepsakesEarned(s.campaignId, days.length).length,
    achievements: earned.filter((a) => a.date >= s.startDate && a.date <= lastPlayed).length,
    ending: last ? { name: last.name, text: last.text } : null,
    lastPlayed,
  }
}

// ---------- the desk's limits ----------

export interface DeskFull {
  kind: DeskKind
  used: number
  max: number
  /** The runs on the desk of that kind, to offer for the shelf. */
  candidates: GameState[]
  message: string
}

/**
 * Is the desk full for a campaign of this kind? `all` is every run (books are
 * ignored). Starting and taking a book down both ask this; desks already over
 * a limit keep every run, the limit only stops adding another.
 */
export function deskFull(campaignId: string, all: GameState[]): DeskFull | null {
  // The tutorial never takes a desk space, and never makes the desk look full.
  if (campaignEntry(campaignId).tutorial) return null
  const kind = deskKind(campaignId)
  const candidates = all.filter((s) => !s.shelved && !campaignEntry(s.campaignId).tutorial && deskKind(s.campaignId) === kind)
  // Free year-round campaigns have their own, smaller cap; paid ones don't count towards it.
  if (kind === 'yearRound' && !isServerReleased(campaignId)) {
    const free = candidates.filter((s) => !isServerReleased(s.campaignId))
    if (free.length >= FREE_YEAR_ROUND_LIMIT)
      return {
        kind,
        used: free.length,
        max: FREE_YEAR_ROUND_LIMIT,
        candidates: free,
        message: `You have ${free.length} of ${FREE_YEAR_ROUND_LIMIT} free year-round campaigns going. Put one on the Bookshelf to start another.`,
      }
  }
  const max = DESK_LIMITS[kind]
  if (candidates.length < max) return null
  const message =
    kind === 'yearRound'
      ? `Your desk is full: ${candidates.length} of ${max} campaigns. Put one on the Bookshelf to start another.`
      : `You already have ${candidates.length} monthly campaigns going. Finish one or put it on the Bookshelf to start this one.`
  return { kind, used: candidates.length, max, candidates, message }
}
