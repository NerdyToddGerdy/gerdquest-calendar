import { useSyncExternalStore } from 'react'
import { hasUnsaved, subscribeUnsaved } from '../storage'

/**
 * Shown while some of the player's play couldn't be stored on this device
 * (storage full, or blocked by the browser), so nobody plays on for days
 * without knowing. It goes by itself once a save works again.
 */
export function SaveNotice({ signedIn, onRetry }: { signedIn: boolean; onRetry: () => void }) {
  const unsaved = useSyncExternalStore(subscribeUnsaved, hasUnsaved, hasUnsaved)
  if (!unsaved) return null
  return (
    <section className="update-prompt" aria-label="Not saved">
      <p className="update-text" role="alert">
        Your latest play isn’t saved: this browser’s storage is full or blocked. Keep this page open, free some space on this device, then try again.
        {!signedIn && ' You can also export your campaigns from Settings.'}
      </p>
      <button type="button" className="update-btn" onClick={onRetry}>Try again</button>
    </section>
  )
}
