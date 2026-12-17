// The time a page is completed at. Seals must come from SERVER time, so a
// device clock can't seal past days; the backend that supplies it is built
// separately. Until then this falls back to the device clock. Swap the
// source with setServerClock (for example a clock corrected by an offset the
// saves API reports) without touching anything else.
import { localISO, type ISODate } from '@questender/engine/calendar'

export interface ServerClock {
  /** Milliseconds since the epoch, as the server sees it. */
  now(): number
}

const deviceClock: ServerClock = { now: () => Date.now() }
let clock: ServerClock = deviceClock

export function setServerClock(c: ServerClock | null) {
  clock = c ?? deviceClock
}

export function serverNow(): number {
  return clock.now()
}

/** The player's local date for a moment (their own timezone, where their days begin). */
export function localDay(ms: number): ISODate {
  return localISO(new Date(ms))
}
