import { useState } from 'react'
import { applyUpdate, useUpdateReady } from '../offline'

/**
 * Shown when a new version of the game has been downloaded in the background
 * (issue #94). Reload switches to it; Later hides the notice, and the new
 * version is used next time the game opens. Saves aren't affected either way.
 */
export function UpdatePrompt() {
  const ready = useUpdateReady()
  const [hidden, setHidden] = useState(false)
  if (!ready || hidden) return null
  return (
    <section className="update-prompt" aria-label="Update ready">
      <output className="update-text">A new version of GerdQuest Calendar is ready.</output>
      <button type="button" className="update-btn" onClick={applyUpdate}>Reload</button>
      <button type="button" className="update-later" onClick={() => setHidden(true)}>Later</button>
    </section>
  )
}
