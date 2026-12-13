import { useState } from 'react'
import type { DraftSummary } from '@gerdquest/api-types/studio'
import { PlayTest } from './PlayTest'
import { RightsDialog } from './RightsDialog'
import { friendly } from './words'

/** What the engine still finds wrong, the play-test, and sending the draft for review. */
export function CheckSection({ problems, draft, saved, busy, onSubmit, savedPack }: { problems: string[]; draft: DraftSummary | null; saved: boolean; busy: boolean; onSubmit: () => void; savedPack: Record<string, unknown> }) {
  const [testing, setTesting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="st-section">
      <h2>Check and send</h2>
      {problems.length ? (
        <>
          <p>
            {problems.length} thing{problems.length === 1 ? '' : 's'} to fix before this campaign can be played or sent for review:
          </p>
          <ul className="st-problems">
            {problems.map((p) => (
              <li key={p}>{friendly(p)}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>No problems found. The game can load this campaign.</p>
      )}

      <h3>Play-test</h3>
      {problems.length ? (
        <p className="st-hint">Fix the problems above first.</p>
      ) : testing ? (
        <PlayTest pack={savedPack} onClose={() => setTesting(false)} />
      ) : (
        <button type="button" onClick={() => setTesting(true)}>Play it from day 1</button>
      )}

      <h3>Send for review</h3>
      {draft?.note && (
        <div className="st-note" role="note">
          <strong>Review note:</strong> {draft.note}
        </div>
      )}
      {draft?.status === 'submitted' && <p>Sent for review. Saving another change takes it back to a draft.</p>}
      {draft?.status === 'approved' && <p>Approved. It will be published soon. Saving another change takes it back to a draft.</p>}
      {draft?.status === 'draft' && (
        <>
          <p className="st-hint">Before it's sent, you'll be asked to confirm you own everything in it, or have the rights to publish it (see the <a href="../terms.html#creators">creator terms</a>).</p>
          <button type="button" className="st-primary" disabled={!!problems.length || !saved || busy} onClick={() => setConfirming(true)}>
            Send for review
          </button>
          {confirming && (
            <RightsDialog
              busy={busy}
              onCancel={() => setConfirming(false)}
              onConfirm={() => {
                setConfirming(false)
                onSubmit()
              }}
            />
          )}
          {!saved && <p className="st-hint">Waiting for your latest changes to save…</p>}
        </>
      )}
    </div>
  )
}
