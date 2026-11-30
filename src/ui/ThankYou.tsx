import { useEffect } from 'react'
import { trackEvent } from '../analytics'
import { Modal } from './Modal'

export interface ThankYouAction {
  label: string
  onClick: () => void
}

interface Props {
  /** What happened, as a short heading ("You’re signed in"). It is also the dialog's name. */
  title: string
  /** Plain sentences confirming it, from the player's view. */
  lines: string[]
  /** The main next step (e.g. "Back to your desk"). */
  primary: ThankYouAction
  /** An optional second step (e.g. "Start a campaign"). */
  secondary?: ThankYouAction
  /** Which action this confirms, for the analytics hook ("sign_in" now; "purchase" with #3). */
  kind: string
  onClose: () => void
}

/**
 * Confirms a finished action and points to the next step (#17). Used after
 * signing in; the campaign purchase (#3) reuses it with the campaign's name
 * and "Start campaign" once the server has confirmed the entitlement.
 */
export function ThankYou({ title, lines, primary, secondary, kind, onClose }: Props) {
  useEffect(() => {
    // Analytics conversion hook (#21): a no-op until an analytics provider exists.
    trackEvent('thank_you_shown', { kind })
  }, [kind])
  return (
    <Modal label={title} onClose={onClose} className="thank-you">
      <div className="thank-you-body" aria-live="polite">
        {lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
      <div className="thank-you-actions">
        <button className="primary" onClick={primary.onClick}>
          {primary.label}
        </button>
        {secondary && <button onClick={secondary.onClick}>{secondary.label}</button>}
      </div>
    </Modal>
  )
}
