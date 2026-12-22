import { useState } from 'react'
import { SENDABLE, type DraftSummary } from '@gerdquest/api-types/studio'
import { PlayTest } from './PlayTest'
import { RightsDialog } from './RightsDialog'
import { friendly } from './words'

/** What the engine still finds wrong, the play-test, and sending the draft for review. */
export function CheckSection({ problems, draft, saved, busy, onSubmit, savedPack }: { problems: string[]; draft: DraftSummary | null; saved: boolean; busy: boolean; onSubmit: (aiArt: boolean) => void; savedPack: Record<string, unknown> }) {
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
      {draft?.status === 'needs_fixes' && draft.note && (
        <div className="st-note" role="note">
          <strong>Needs fixes:</strong> {draft.note}
        </div>
      )}
      {draft?.status === 'submitted' && <p>Sent: waiting for an admin to review it. Saving another change takes it back to a draft.</p>}
      {draft?.status === 'in_review' && <p>In review: an admin is reading it. Saving another change takes it back to a draft.</p>}
      {draft?.status === 'approved' && <p>Approved: ready to publish. Saving another change takes it back to a draft.</p>}
      {draft?.status === 'published' && <p>Published. Saving a change starts a new version, which is reviewed again; the published one stays live meanwhile.</p>}
      {draft?.status === 'taken_down' && <p>Taken down: no longer offered to new players. Saving a change starts a new version to send for review.</p>}
      {draft?.published && draft.status !== 'published' && draft.status !== 'taken_down' && <p className="st-hint">A version of this campaign is published; this is a newer one.</p>}
      {draft && SENDABLE.includes(draft.status) && (
        <>
          <p className="st-hint">Before it's sent, you'll be asked to confirm you have the rights to publish it (see the <a href="../terms.html#creators">creator terms</a>).</p>
          <button type="button" className="st-primary" disabled={!!problems.length || !saved || busy} onClick={() => setConfirming(true)}>
            Send for review
          </button>
          {confirming && (
            <RightsDialog
              busy={busy}
              onCancel={() => setConfirming(false)}
              onConfirm={(aiArt) => {
                setConfirming(false)
                onSubmit(aiArt)
              }}
            />
          )}
          {!saved && <p className="st-hint">Waiting for your latest changes to save…</p>}
        </>
      )}
    </div>
  )
}
