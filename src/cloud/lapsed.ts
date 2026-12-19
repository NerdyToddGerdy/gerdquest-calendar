// A sign-in that ran out (#2): the account's campaigns stay on this device,
// hidden, until someone signs in again. The same account picks up where it
// left off (the sync ledger is intact, so anything not yet sent goes up). A
// different account must not inherit them, so they're cleared before its
// first sync.
import { clearLapsed, lapsedAccount } from './auth'

/** After a sign-in finishes: settle the desk of an account whose sign-in had run out here. */
export function settleLapsed(signedInSub: string | null, desk: { reset(): void; clear(): void }): 'same' | 'other' | null {
  const was = lapsedAccount()
  if (!was) return null
  const other = !!was.sub && was.sub !== signedInSub
  if (other) {
    desk.reset()
    desk.clear()
  }
  clearLapsed()
  return other ? 'other' : 'same'
}
