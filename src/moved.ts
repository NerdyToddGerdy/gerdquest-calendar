// The game's move to its own address (ADR 0008). The old address keeps
// running the same game, built with VITE_MOVED_TO, and offers to carry the
// player's campaigns over: they go as a save code in the link's fragment
// (after the #), which browsers never send to any server. The new address
// takes the code out of its address bar straight away and asks before
// importing it.

/** Where the game lives now: set only in the old address's build. */
export const MOVED_TO: string | null = (import.meta.env.VITE_MOVED_TO as string | undefined) || null

const KEY = 'carry'
/**
 * Past this, a link is too long for some browsers to open reliably; the
 * notice then points to Export and Import instead.
 */
export const MAX_CARRY_LENGTH = 1_000_000

/** The new address's game page, with the campaigns' save code in its fragment. */
export function carryLink(movedTo: string, code: string): string {
  const u = new URL(movedTo)
  u.hash = `${KEY}=${code}`
  return u.href
}

/**
 * The save code a carry link brought, once: it is removed from the address
 * bar (and that history entry) so it isn't bookmarked, shared or kept.
 */
export function takeCarried(loc: Pick<Location, 'hash' | 'pathname' | 'search'> = location, hist: Pick<History, 'replaceState' | 'state'> = history): string | null {
  const m = new RegExp(`^#${KEY}=(.+)$`).exec(loc.hash)
  if (m) {
    hist.replaceState(hist.state, '', loc.pathname + loc.search)
    taken = m[1]!
  }
  // The same answer again for this page load (React may run an initializer twice).
  return taken
}
let taken: string | null = null

/** The new address's name, for the notice ("calendar.nerdygerdy.net"). */
export const hostOf = (url: string) => new URL(url).host
