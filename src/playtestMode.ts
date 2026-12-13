// The play-test frame (play/?playtest inside the creator page): the real game
// with a draft loaded. src/playtestGate.ts sets __GQ_PLAYTEST__ before any of
// the game's code runs; then the game
// keeps nothing (its storage is in memory), has no account, sends no counts or
// feedback, and "today" is whatever the creator picks.
import type { ISODate } from '@questender/engine/calendar'

interface Playtest {
  today?: ISODate
}

const flag = (): Playtest | undefined => (globalThis as { __GQ_PLAYTEST__?: Playtest }).__GQ_PLAYTEST__

/** True inside the play-test frame. */
export const inPlaytest = (): boolean => !!flag()

/** The play-test's pretend today, if the creator picked one. */
export const playtestToday = (): ISODate | null => flag()?.today ?? null

const listeners = new Set<() => void>()

/** Moves the play-test's today (does nothing outside the frame). */
export function setPlaytestToday(date: ISODate): void {
  const f = flag()
  if (!f) return
  f.today = date
  for (const l of listeners) l()
}

/** Calls `fn` whenever the play-test's today moves; returns the unsubscribe. */
export function onPlaytestToday(fn: () => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
