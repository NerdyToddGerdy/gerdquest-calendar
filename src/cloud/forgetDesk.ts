// Signing out takes the account's play off this device: its campaigns, its
// calendar notes and its progress record. They are in the cloud, and come back
// on the next sign-in. Preferences (theme, sound, tips) stay.
//
// The page reloads after signing out, so nothing still held in memory can be
// saved back. In case a save lands between clearing and the reload, the
// clearing is marked and done once more as the next page starts.
import { clearEntries } from '../calendarNotes'
import { clearProgress } from '../progressStore'
import { clearAllSlots } from '../save'
import { readString, removeKey, writeString } from '../storage'

const PENDING_KEY = 'gerdquest.cloud.forgetDesk'

/** Remove the signed-out account's campaigns, notes and progress from this device (the page reloads next). */
export function forgetDesk() {
  writeString(PENDING_KEY, '1')
  clearDesk()
}

/** The same clearing with no reload to follow: before a different account's first sync, on this page. */
export function clearDesk() {
  clearAllSlots()
  clearEntries()
  clearProgress()
}

/** As a page starts: finish a sign-out's clearing if one was marked. Returns whether it did. */
export function finishForgetDesk(): boolean {
  if (readString(PENDING_KEY) === null) return false
  clearAllSlots()
  clearEntries()
  clearProgress()
  removeKey(PENDING_KEY)
  return true
}
