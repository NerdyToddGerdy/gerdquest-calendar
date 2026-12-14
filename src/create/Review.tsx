import { useState } from 'react'
import type { DraftSummary } from '@gerdquest/api-types/studio'
import { DraftTable } from './DraftTable'
import { COLUMNS, PAGE_STAGE, publishCommand, type DraftColumn } from './draftColumns'
import type { StudioClient } from './studioClient'

/**
 * For admins: drafts others sent, as a table to approve or send back with a
 * note. An approved one shows the commands that publish it to dev, prod or
 * both (`npm run studio:publish`).
 */
export function Review({ drafts, client, onChanged, onRead, stage = PAGE_STAGE }: { drafts: DraftSummary[]; client: StudioClient; onChanged: () => void; onRead: (id: string) => void; stage?: string }) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const run = (p: Promise<void>) => void p.then(onChanged, (e: Error) => setError(e.message))
  const art: DraftColumn = {
    key: 'art',
    label: 'Art',
    sort: (d) => (d.rights?.aiArt === false ? 'Own art' : d.rights?.aiArt ? 'AI art: free only' : 'Not asked: free only'),
  }
  const state: DraftColumn = { key: 'status', label: 'Status', sort: (d) => (d.status === 'approved' ? 'Approved' : 'Waiting') }
  const act: DraftColumn = {
    key: 'act',
    label: 'Action',
    sort: (d) => d.status,
    cell: (d) =>
      d.status === 'approved' ? (
        <div className="st-hint">
          Publish to{' '}
          {(['dev', 'prod', 'both'] as const).map((to) => (
            <code key={to} className="st-cmd">{publishCommand(d, to, stage)}</code>
          ))}
        </div>
      ) : (
        <div className="st-row">
          <button type="button" className="st-primary st-small" onClick={() => run(client.approve(d.id))}>Approve</button>
          <input aria-label={`Note for the creator of ${d.title}`} placeholder="Note for the creator" value={notes[d.id] ?? ''} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} maxLength={2000} />
          <button type="button" className="st-small" disabled={!notes[d.id]?.trim()} onClick={() => run(client.sendBack(d.id, notes[d.id]!.trim()))}>Send back</button>
        </div>
      ),
  }
  return (
    <section>
      <h2>To review</h2>
      {error && <p role="alert" className="st-error">{error}</p>}
      {drafts.length === 0 ? (
        <p>Nothing waiting.</p>
      ) : (
        <DraftTable label="To review" drafts={drafts} columns={[COLUMNS.title(onRead), COLUMNS.owner, state, art, COLUMNS.updated, act]} />
      )}
    </section>
  )
}
