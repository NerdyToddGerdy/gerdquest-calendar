import { useEffect, useId, useRef, useState } from 'react'

/**
 * Asked every time a creator sends a campaign for review: they must confirm
 * they have the rights to publish it, and borrow nothing from other works
 * without consent, and say whether any of its pictures are AI-generated (such
 * a campaign may be published free, but isn't sold at this time). The server
 * refuses a submission without this confirmation and records it on the draft
 * (RIGHTS_STATEMENT_VERSION in api-types: change it with this wording).
 * A native modal <dialog>: Esc cancels, focus stays inside it.
 */
export function RightsDialog({ busy, onConfirm, onCancel }: { busy: boolean; onConfirm: (aiArt: boolean) => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [agreed, setAgreed] = useState(false)
  const [aiArt, setAiArt] = useState<boolean | null>(null)
  const title = useId()
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog ref={ref} className="st-dialog" aria-labelledby={title} onClose={onCancel}>
      <h2 id={title}>Before you send it</h2>
      <p>We can only publish campaigns their creators have the right to share. Everything in this campaign counts: its story, characters, names and pictures.</p>
      <fieldset className="st-ai-art">
        <legend>AI-generated art</legend>
        <p className="st-hint">Campaigns with AI-generated art may be published free, but won&apos;t be sold at this time.</p>
        <label className="st-check">
          <input type="radio" name="ai-art" checked={aiArt === false} onChange={() => setAiArt(false)} />
          None of its pictures were made with AI
        </label>
        <label className="st-check">
          <input type="radio" name="ai-art" checked={aiArt === true} onChange={() => setAiArt(true)} />
          Some or all of its pictures were made with AI (free only)
        </label>
      </fieldset>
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
        <button type="button" className="st-primary" disabled={!agreed || aiArt === null || busy} onClick={() => aiArt !== null && onConfirm(aiArt)}>
          Confirm and send
        </button>
      </div>
    </dialog>
  )
}
