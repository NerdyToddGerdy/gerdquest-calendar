import { useRef, type ReactNode } from 'react'
import { useDialogFocus } from './dialogFocus'

interface Props {
  label: string
  onClose: () => void
  children: ReactNode
}

/** An accessible dialog: Esc closes, Tab stays inside, focus returns to where it came from. */
export function Modal({ label, onClose, children, className = 'code-dialog' }: Props & { className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  useDialogFocus(box, onClose)

  return (
    // Backdrop click is a mouse convenience only; keyboard users close with Esc (handled above) or the Close button.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="hero-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className={`hero-modal ${className}`}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a modal with its own focus trap over a click-away backdrop; native <dialog> would need showModal() and a top-layer rewrite
        role="dialog" aria-modal="true" aria-label={label}>
        <div className="settings-bar">
          <h2>{label}</h2>
          <button onClick={onClose} aria-label={`Close ${label.toLowerCase()}`}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/**
 * A pop-out panel (Customize, Settings): a sheet that slides out from the top
 * right, under the token menu it was opened from. Full screen on phones.
 */
export function Panel({ label, onClose, children, className = '' }: Props & { className?: string }) {
  const box = useRef<HTMLElement>(null)
  useDialogFocus(box, onClose)
  return (
    // Scrim click is a mouse convenience only; keyboard users close with Esc (handled above) or the Close button.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="panel-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside ref={box} className={`panel ${className}`}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a modal sheet with its own focus trap over a click-away scrim; native <dialog> would need showModal() and a top-layer rewrite
        role="dialog" aria-modal="true" aria-label={label}>
        <div className="panel-bar">
          <h2>{label}</h2>
          <button className="panel-close" onClick={onClose} aria-label={`Close ${label.toLowerCase()}`}>
            ✕
          </button>
        </div>
        {children}
      </aside>
    </div>
  )
}
