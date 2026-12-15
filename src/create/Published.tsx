import { useEffect, useState } from 'react'
import type { PublishedCampaign } from '@gerdquest/api-types/commerce'
import type { AdminClient } from './adminClient'
import { PAGE_STAGE, shortTime } from './draftColumns'
import { SortTable, type Column } from './SortTable'

/**
 * For admins (ADR 0012): what's published on this stage, with Archive and
 * Restore. Archiving stops offering a campaign to new players; anyone with a
 * run of it (or who bought it) keeps it. Nothing is deleted.
 */
export function Published({ admin, version }: { admin: AdminClient; version: number }) {
  const [rows, setRows] = useState<PublishedCampaign[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let live = true
    admin.published().then(
      (r) => live && setRows(r),
      (e: unknown) => live && setError((e as Error).message),
    )
    return () => {
      live = false
    }
  }, [admin, version, reload])

  async function setArchived(p: PublishedCampaign, archived: boolean) {
    setBusy(true)
    setError(null)
    try {
      await admin.archive(p.campaignId, archived)
      setDone(archived ? `${p.title} is archived: no longer offered to new players. Anyone who has it keeps it.` : `${p.title} is offered again.`)
      setConfirming(null)
      setReload((n) => n + 1)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const columns: Column<PublishedCampaign>[] = [
    { key: 'title', label: 'Title', sort: (p) => p.title.toLocaleLowerCase(), cell: (p) => p.title },
    { key: 'id', label: 'Campaign id', sort: (p) => p.campaignId, cell: (p) => <code>{p.campaignId}</code> },
    { key: 'price', label: 'Price', sort: (p) => (p.free ? 'Free' : 'For sale'), cell: (p) => (p.free ? 'Free' : 'For sale') },
    { key: 'updated', label: 'Published', sort: (p) => p.updated, cell: (p) => shortTime(p.updated) },
    { key: 'state', label: 'State', sort: (p) => (p.archived ? `archived ${p.archived}` : 'offered'), cell: (p) => (p.archived ? `Archived ${shortTime(p.archived)}` : 'Offered') },
    {
      key: 'act',
      label: 'Action',
      sort: (p) => (p.archived ? 1 : 0),
      cell: (p) =>
        p.archived ? (
          <button type="button" className="st-small" disabled={busy} onClick={() => void setArchived(p, false)}>Restore</button>
        ) : confirming === p.campaignId ? (
          <span className="st-row">
            <button type="button" className="st-small st-danger" disabled={busy} onClick={() => void setArchived(p, true)}>Yes, archive</button>
            <button type="button" className="st-small" onClick={() => setConfirming(null)}>Cancel</button>
          </span>
        ) : (
          <button type="button" className="st-small" aria-label={`Archive ${p.title}`} onClick={() => setConfirming(p.campaignId)}>Archive</button>
        ),
    },
  ]

  return (
    <section>
      <h2>Published on {PAGE_STAGE}</h2>
      <p className="st-hint">Archiving stops offering a campaign to new players; anyone with a run of it, or who bought it, keeps it. Nothing is deleted, and Restore offers it again.</p>
      {error && <p role="alert" className="st-error">{error}</p>}
      {done && <output className="st-ok st-block">{done}</output>}
      {!rows ? !error && <output>Loading…</output> : rows.length === 0 ? <p>Nothing is published here yet.</p> : <SortTable label={`Published on ${PAGE_STAGE}`} rows={rows} columns={columns} rowKey={(p) => p.campaignId} initial="title" />}
    </section>
  )
}
