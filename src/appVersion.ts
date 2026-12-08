// The app's version and the "What's new" dot. Kept apart from changelog.ts (the
// release notes, loaded only with What's new) so the always-loaded code doesn't
// carry every release. A test checks the newest release is this version.
import { readString, writeString } from './storage'

declare const __APP_VERSION__: string

export const APP_VERSION: string = __APP_VERSION__

const SEEN_KEY = 'questender.seenVersion'

/** Has the player opened What's new since the latest release? */
export function seenLatest(): boolean {
  // Unreadable storage counts as seen, so the dot never sticks.
  return readString(SEEN_KEY, APP_VERSION) === APP_VERSION
}

export function markSeen(): void {
  writeString(SEEN_KEY, APP_VERSION)
}
