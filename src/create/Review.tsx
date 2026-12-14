import { useState } from 'react'
import { paidPublishProblem, type DraftSummary } from '@gerdquest/api-types/studio'
import { ApiError } from '../cloud/request'
import type { AdminClient } from './adminClient'
import { DraftTable } from './DraftTable'
import { COLUMNS, PAGE_STAGE, publishCommand, type DraftColumn } from './draftColumns'
import type { StudioClient } from './studioClient'

/**
 * For admins: drafts others sent, as a table to approve or send back with a
 * note. An approved one has Publish buttons (ADR 0012): free, or for sale when
 * its creator said it has no AI-generated art. Each publishes to this page's
 * own stage; the other stage is the admin tool's (`npm run studio:publish`).
 */
export function Review({ drafts, client, admin, onChanged, onPublished, onRead, stage = PAGE_STAGE }: { drafts: DraftSummary[]; client: StudioClient; admin?: AdminClient; onChanged: () => void; onPublished?: () => void; onRead: (id: string) => void; stage?: string }) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const run = (p: Promise<void>) => void p.then(onChanged, (e: Error) => setError(e.message))
  const other = stage === 'prod' ? 'dev' : 'prod'

  async function publish(d: DraftSummary, free: boolean) {
    if (!admin) return
    setBusy(d.id)
    setError(null)
    setProblems([])
    setDone(null)
    try {
      // The draft as saved now: still approved, then sent whole to the commerce service, which checks it again.
      const { draft, pack } = await client.get(d.id)
      if (draft.status !== 'approved') throw new Error(`"${draft.title}" isn't approved any more (it was changed since). Review it again first.`)
      const out = await admin.publish(pack as Record<string, unknown>, free)
      setDone(
        `Published "${draft.title}" on ${stage} as ${out.campaignId}, ${free ? 'free for everyone' : 'for sale'}${out.previous ? ` (replacing version ${out.previous})` : ''}.${out.archived ? ' It stays archived until you restore it below.' : ''}`,
      )
      onPublished?.()
    } catch (e) {
      const listed = e instanceof ApiError ? (e.body as { problems?: string[] } | null)?.problems : undefined
      setError(`Couldn't publish "${d.title}": ${(e as Error).message}`)
      if (listed?.length) setProblems(listed)
    } finally {
      setBusy(null)
    }
  }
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
        d.builtIn ? (
          <span className="st-hint">Ships with the game: published from the studio in a later step (ADR 0011).</span>
        ) : (
          <div>
            <div className="st-row">
              <button type="button" className="st-primary st-small" disabled={!admin || busy !== null} onClick={() => void publish(d, true)}>
                Publish free on {stage}
              </button>
              <button type="button" className="st-small" disabled={!admin || busy !== null || !!paidPublishProblem(d.rights)} title={paidPublishProblem(d.rights) ?? undefined} onClick={() => void publish(d, false)}>
                Publish for sale on {stage}
              </button>
            </div>
            {paidPublishProblem(d.rights) && <p className="st-hint">Free only: {paidPublishProblem(d.rights)}.</p>}
            <details className="st-hint">
              <summary>Publish on {other} too</summary>
              From the admin tool, or run <code className="st-cmd">{publishCommand(d, other, stage)}</code>
            </details>
          </div>
        )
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
      {error && (
        <div role="alert" className="st-error">
          <p>{error}</p>
          {problems.length > 1 && (
            <ul>
              {problems.slice(1).map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {done && <output className="st-ok st-block">{done}</output>}
      {drafts.length === 0 ? (
        <p>Nothing waiting.</p>
      ) : (
        <DraftTable label="To review" drafts={drafts} columns={[COLUMNS.title(onRead), COLUMNS.owner, state, art, COLUMNS.updated, act]} />
      )}
    </section>
  )
}
