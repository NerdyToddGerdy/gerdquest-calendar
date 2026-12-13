// Messages between the creator page and its play-test frame (play/?playtest).
// Both are on the same origin; each side checks the other's window and origin.
import type { ISODate } from '@questender/engine/calendar'

export type ToFrame =
  /** Load this draft and start a run of it. */
  | { type: 'start'; pack: Record<string, unknown>; seed: number; heroId?: string; today?: ISODate }
  /** Pretend today is this date. */
  | { type: 'today'; date: ISODate }

export interface PlaytestDay {
  title: string
  /** The page's first date in this run. */
  date: ISODate
}

export type FromFrame =
  | { type: 'ready' }
  | { type: 'started'; days: PlaytestDay[]; heroes: { id: string; name: string }[]; heroId?: string; today: ISODate }
  | { type: 'error'; message: string }

/** The id the draft plays under in the frame (never a real campaign's). */
export const PLAYTEST_ID = 'studio-playtest'
