// What to tell a player right after they sign in (#17): once per sign-in, never
// on a plain reload. The sign-in redirect records it here after the first sync;
// the desk takes it once and shows it as a thank-you.
import type { RemoteChanges } from './sync'

export interface SignInWelcome {
  /** Whether the first sync finished cleanly. */
  synced: boolean
  /** Campaigns on this desk that are now backed up, or null when that isn't known yet. */
  backedUp: number | null
  /** Campaigns that came from the player's other devices. */
  broughtIn: number
}

/** Work out the welcome from the first sync's result (null when it hadn't finished) and the campaigns on this device. */
export function welcomeFor(changes: RemoteChanges | null, phase: string, campaigns: number): SignInWelcome {
  const synced = changes !== null && phase === 'idle'
  const broughtIn = changes?.slots.length ?? 0
  return { synced, broughtIn, backedUp: synced ? Math.max(0, campaigns - broughtIn) : null }
}

let pending: SignInWelcome | null = null
export function setSignInWelcome(w: SignInWelcome | null) {
  pending = w
}
/** The welcome for the sign-in that just finished, once (then forgotten). */
export function takeSignInWelcome(): SignInWelcome | null {
  const w = pending
  pending = null
  return w
}

const campaigns = (n: number) => `${n} ${n === 1 ? 'campaign' : 'campaigns'}`

/** Plain words for the thank-you: what happened, from the player's view. */
export function welcomeLines(w: SignInWelcome): string[] {
  if (!w.synced) {
    return [
      'You’re signed in. Your first backup hasn’t finished yet, and it will keep trying on its own.',
      'Your campaigns stay safe on this device in the meantime.',
    ]
  }
  const lines: string[] = []
  if (w.broughtIn > 0) lines.push(`We brought ${campaigns(w.broughtIn)} from your other devices onto this desk.`)
  if (w.backedUp) lines.push(`${campaigns(w.backedUp)} on this desk ${w.backedUp === 1 ? 'is' : 'are'} backed up.`)
  if (!w.broughtIn && !w.backedUp) lines.push('You’re signed in. Campaigns you start here will back up on their own.')
  lines.push('Sign in on another device and your desk will match.')
  return lines
}
