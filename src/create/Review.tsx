import { useState } from 'react'
import type { DraftSummary } from '@gerdquest/api-types/studio'
import type { StudioClient } from './studioClient'

/** For owners: drafts other creators sent, to approve or send back with a note. Publishing is `npm run studio:publish`. */
export function Review({ drafts, client, onChanged, onRead }: { drafts: DraftSummary[]; client: StudioClient; onChanged: () => void; onRead: (id: string) => void }) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const run = (p: Promise<void>) => void p.then(onChanged, (e: Error) => setError(e.message))
  return (
    <section>
      <h2>To review</h2>
      {error && <p role="alert" className="st-error">{error}</p>}
      {drafts.length === 0 && <p>Nothing waiting.</p>}
      <ul className="st-drafts">
        {drafts.map((d) => (
          <li key={d.id}>
            <strong>{d.title}</strong> <span className="st-badge">{d.status === 'approved' ? 'Approved' : 'Waiting'}</span>{' '}
            {d.rights?.aiArt !== false && <span className="st-badge">{d.rights?.aiArt ? 'AI art: free only' : 'Not asked about AI art: free only'}</span>}{' '}
            <button type="button" className="st-small" onClick={() => onRead(d.id)}>Read and play-test</button>
            {d.status === 'approved' ? (
              <p className="st-hint">
                Publish with <code>npm run studio:publish -- {d.id}{d.rights?.aiArt === false ? '' : ' --free'}</code>
              </p>
            ) : (
              <div className="st-row">
                <button type="button" className="st-primary" onClick={() => run(client.approve(d.id))}>Approve</button>
                <label>
                  Note for the creator{' '}
                  <input value={notes[d.id] ?? ''} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} maxLength={2000} />
                </label>
                <button type="button" disabled={!notes[d.id]?.trim()} onClick={() => run(client.sendBack(d.id, notes[d.id]!.trim()))}>Send back</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
