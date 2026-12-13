import { useEffect, useId, useRef, useState } from 'react'

/**
 * Asked every time a creator sends a campaign for review: they must confirm
 * they have the rights to publish it, and borrow nothing from other works
 * without consent. The server
 * refuses a submission without this confirmation and records it on the draft
 * (RIGHTS_STATEMENT_VERSION in api-types: change it with this wording).
 * A native modal <dialog>: Esc cancels, focus stays inside it.
 */
export function RightsDialog({ busy, onConfirm, onCancel }: { busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [agreed, setAgreed] = useState(false)
  const title = useId()
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog ref={ref} className="st-dialog" aria-labelledby={title} onClose={onCancel}>
      <h2 id={title}>Before you send it</h2>
      <p>We can only publish campaigns their creators have the right to share. Everything in this campaign counts: its story, characters, names and pictures.</p>
      <label className="st-check st-rights">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>I have the rights to publish it. It uses no characters, art, names or stories from other games, books, films or shows, even renamed, without consent.</span>
      </label>
      <p className="st-hint">
        Sending it also means you agree to the{' '}
        <a href="../terms.html#creators" target="_blank" rel="noreferrer">
          creator terms
        </a>
        , including the licence they give us to publish it.
      </p>
      <div className="st-row st-dialog-actions">
        <button type="button" onClick={() => ref.current?.close()}>
          Cancel
        </button>
        <button type="button" className="st-primary" disabled={!agreed || busy} onClick={onConfirm}>
          Confirm and send
        </button>
      </div>
    </dialog>
  )
}
