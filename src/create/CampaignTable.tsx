import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CampaignStats, CampaignStatsResponse } from '@gerdquest/api-types/analytics'
import type { PublishedCampaign } from '@gerdquest/api-types/commerce'
import { DRAFT_STATUSES, STATUS_LABELS, type DraftListResponse, type DraftStatus } from '@gerdquest/api-types/studio'
import { ApiError } from '../cloud/request'
import type { AdminClient } from './adminClient'
import { RightsDialog } from './RightsDialog'
import {
  actionsFor,
  campaignRows,
  completion,
  filterRows,
  liveId,
  NO_FILTERS,
  ownerChoices,
  pagesPerRun,
  statsOf,
  statusCounts,
  statusLabel,
  statusSort,
  trend,
  type Action,
  type ActionId,
  type CampaignRow,
  type Filters,
  type Viewer,
  confirmWarnings,
  sentLabel,
} from './campaignRows'
import { publishCommand, shortTime } from './draftColumns'
import { SortTable, type Column, type SortBy } from './SortTable'
import type { StudioClient } from './studioClient'

// The campaign studio's one table: every campaign the viewer can see, with
// its owner and lifecycle status, filterable and sortable, with checkboxes
// and a toolbar for what can be done with the ones ticked. Two views of the
// same rows: Workflow (where each campaign is) and Monitoring (how it plays).

export type TableView = 'workflow' | 'monitoring'

const VIEWS: [TableView, string][] = [
  ['workflow', 'Workflow'],
  ['monitoring', 'Monitoring'],
]
const PERIODS = [7, 30, 90, 365]
/** Columns a view hides until the viewer ticks them in the Columns menu. */
const HIDDEN_AT_FIRST: Record<TableView, string[]> = { workflow: ['edits'], monitoring: [] }
/** Where each view's rows start sorted. */
const SORT_AT_FIRST: Record<TableView, SortBy> = { workflow: { key: 'updated', up: false }, monitoring: { key: 'pages', up: false } }
/** Columns that sort high to low first: times and numbers. */
const DESCENDING_FIRST = ['updated', 'published', 'started', 'finished', 'completion', 'pages', 'perRun', 'rating', 'trend']

/** Owners sort you first, then other creators by email, the game, shared, and campaigns with no draft. */
const OWNER_ORDER: Record<CampaignRow['owner'], number> = { you: 0, other: 1, game: 2, shared: 3, none: 4 }

const columnsKey = (v: TableView) => `gerdquest.studio.columns.${v}`

/** The view, filters and sort from the page's address, so a filtered view can be linked. */
function fromAddress(): { view: TableView; filters: Filters; sort?: SortBy } {
  if (typeof location === 'undefined') return { view: 'workflow', filters: NO_FILTERS }
  const q = new URLSearchParams(location.search)
  const view: TableView = q.get('view') === 'monitoring' ? 'monitoring' : 'workflow'
  const statuses = (q.get('status') ?? '').split(',').filter((s): s is DraftStatus => (DRAFT_STATUSES as readonly string[]).includes(s))
  const key = q.get('sort')
  return { view, filters: { q: q.get('q') ?? '', statuses, owner: q.get('owner') ?? 'all' }, ...(key ? { sort: { key, up: q.get('dir') === 'asc' } } : {}) }
}

function toAddress(view: TableView, f: Filters, sort: SortBy) {
  if (typeof history === 'undefined') return
  const q = new URLSearchParams(location.search)
  const set = (k: string, v: string | null) => (v ? q.set(k, v) : q.delete(k))
  set('view', view === 'workflow' ? null : view)
  set('status', f.statuses.join(',') || null)
  set('owner', f.owner === 'all' ? null : f.owner)
  set('q', f.q.trim() || null)
  const first = SORT_AT_FIRST[view]
  const same = sort.key === first.key && sort.up === first.up
  set('sort', same ? null : sort.key)
  set('dir', same ? null : sort.up ? 'asc' : 'desc')
  const s = q.toString()
  history.replaceState(history.state, '', `${location.pathname}${s ? `?${s}` : ''}${location.hash}`)
}

function readHidden(v: TableView): string[] {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(columnsKey(v))
    const x = raw ? (JSON.parse(raw) as unknown) : null
    return Array.isArray(x) ? x.filter((k): k is string => typeof k === 'string') : HIDDEN_AT_FIRST[v]
  } catch {
    return HIDDEN_AT_FIRST[v]
  }
}

const message = (e: unknown) => {
  const listed = e instanceof ApiError ? (e.body as { problems?: string[] } | null)?.problems : undefined
  return `${(e as Error).message}${listed?.length ? `: ${listed.slice(0, 3).join('; ')}${listed.length > 3 ? '…' : ''}` : ''}`
}

/** Saves text as a file in the browser's downloads. */
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const fileName = (pack: Record<string, unknown>, title: string) => `${typeof pack.id === 'string' && pack.id ? pack.id : title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign'}.json`

export interface CampaignTableProps {
  list: DraftListResponse
  client: StudioClient
  /** Admins: the catalog, publishing and taking down. */
  admin?: AdminClient
  viewer: Viewer
  /** The numbers behind Monitoring: every campaign's for admins, a creator's own otherwise. */
  loadStats?: (days: number) => Promise<CampaignStatsResponse>
  onOpen: (id: string, readOnly?: boolean) => void
  onChanged: () => void
  /** For tests (no effects run when rendered to a string): what would have loaded. */
  initial?: { view?: TableView; filters?: Filters; catalog?: PublishedCampaign[]; stats?: CampaignStatsResponse; selected?: string[] }
}

export function CampaignTable({ list, client, admin, viewer, loadStats, onOpen, onChanged, initial }: CampaignTableProps) {
  const [address] = useState(fromAddress)
  const [view, setViewState] = useState<TableView>(initial?.view ?? address.view)
  const [filters, setFilters] = useState<Filters>(initial?.filters ?? address.filters)
  const [sort, setSort] = useState<SortBy>(address.sort ?? SORT_AT_FIRST[initial?.view ?? address.view])
  const [hidden, setHidden] = useState<Record<TableView, string[]>>(() => ({ workflow: readHidden('workflow'), monitoring: readHidden('monitoring') }))
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial?.selected ?? []))
  const [catalog, setCatalog] = useState<PublishedCampaign[]>(initial?.catalog ?? [])
  const [catalogVersion, setCatalogVersion] = useState(0)
  const [days, setDays] = useState(30)
  const [stats, setStats] = useState<CampaignStatsResponse | null>(initial?.stats ?? null)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [asking, setAsking] = useState<ActionId | null>(null)
  const [run, setRun] = useState<{ label: string; done: number; total: number } | null>(null)
  const [outcome, setOutcome] = useState<{ ok: string | null; failed: string[] } | null>(null)
  const [creating, setCreating] = useState(false)

  // The catalog: what's published on this stage, for admins.
  useEffect(() => {
    if (!admin || !viewer.admin) return
    let live = true
    admin.published().then(
      (r) => live && setCatalog(r),
      () => {},
    )
    return () => {
      live = false
    }
  }, [admin, viewer.admin, catalogVersion])

  // Monitoring's numbers, when it's showing.
  useEffect(() => {
    if (view !== 'monitoring' || !loadStats) return
    let live = true
    loadStats(days).then(
      (r) => live && (setStats(r), setStatsError(null)),
      (e: unknown) => live && setStatsError(`The numbers didn't load: ${(e as Error).message}`),
    )
    return () => {
      live = false
    }
  }, [view, days, loadStats])

  useEffect(() => toAddress(view, filters, sort), [view, filters, sort])

  const rows = useMemo(() => campaignRows(list.drafts, viewer.admin ? catalog : []), [list.drafts, catalog, viewer.admin])
  const shown = useMemo(() => filterRows(rows, filters), [rows, filters])
  const counts = useMemo(() => statusCounts(rows, filters), [rows, filters])
  const byCampaign = useMemo(() => new Map<string, CampaignStats>((stats?.campaigns ?? []).map((c) => [c.campaign, c])), [stats])
  // Only what's still shown counts as selected: a filter can hide a ticked row.
  const picked = shown.filter((r) => selected.has(r.key))
  const actions = actionsFor(picked, viewer)

  const changeFilters = (f: Filters) => {
    setFilters(f)
    setSelected(new Set())
  }
  const setView = (v: TableView) => {
    setViewState(v)
    if (!columnsFor(v).some((c) => c.key === sort.key)) setSort(SORT_AT_FIRST[v])
  }
  const toggleColumn = (key: string, on: boolean) => {
    const next = on ? hidden[view].filter((k) => k !== key) : [...hidden[view], key]
    setHidden({ ...hidden, [view]: next })
    try {
      localStorage.setItem(columnsKey(view), JSON.stringify(next))
    } catch {
      /* storage off: the choice lasts this visit */
    }
  }

  function open(r: CampaignRow) {
    const d = r.draft
    if (!d) return
    const theirs = d.mine === false && !d.builtIn
    // An admin opening a creator's sent campaign is reviewing it: read it, and it's in review now.
    const reviewing = viewer.admin && theirs && (r.status === 'submitted' || r.status === 'in_review')
    if (reviewing && r.status === 'submitted') void client.startReview(d.id).catch(() => {})
    onOpen(d.id, !!d.shared || reviewing)
  }

  /** Runs one step per row, in turn, then says what happened and reloads. */
  async function each(label: string, targets: CampaignRow[], step: (r: CampaignRow) => Promise<void>, done: (n: number) => string) {
    setAsking(null)
    setOutcome(null)
    setRun({ label, done: 0, total: targets.length })
    const failed: string[] = []
    const keep = new Set<string>()
    for (const [i, r] of targets.entries()) {
      try {
        await step(r)
      } catch (e) {
        failed.push(`"${r.title}": ${message(e)}`)
        keep.add(r.key)
      }
      setRun({ label, done: i + 1, total: targets.length })
    }
    setRun(null)
    const ok = targets.length - failed.length
    setOutcome({ ok: ok ? done(ok) : null, failed })
    // What failed stays ticked, to try again.
    setSelected(keep)
    onChanged()
    if (viewer.admin) setCatalogVersion((n) => n + 1)
  }
  const plural = (n: number) => `${n} campaign${n === 1 ? '' : 's'}`

  async function publish(r: CampaignRow, free: boolean) {
    if (!admin || !r.draft) throw new Error('Publishing is for admins')
    // The draft as saved now: still approved, then sent whole to the commerce service, which checks it again.
    const { draft, pack } = await client.get(r.draft.id)
    if (draft.status !== 'approved') throw new Error("it isn't ready to publish any more (it was changed since); review it again first")
    const out = await admin.publish(pack as Record<string, unknown>, free)
    await client.markPublished(draft.id, out.campaignId, free)
  }
  async function setDown(r: CampaignRow, down: boolean) {
    const id = liveId(r)
    if (!admin || !id) throw new Error('Taking down is for admins')
    await admin.archive(id, down)
    if (r.draft) await client.takeDown(r.draft.id, down)
  }

  function act(a: Action, note?: string, aiArt?: boolean) {
    const rows = picked // the rows ticked when the button (or its dialog) was pressed
    switch (a.id) {
      case 'sendForReview':
        return void each('Sending for review', rows, async (r) => void (await client.submit(r.draft!.id, !!aiArt)), (n) => `${plural(n)} sent: needs review.`)
      case 'startReview':
        return void each('Starting review', rows, (r) => client.startReview(r.draft!.id), (n) => `${plural(n)} in review.`)
      case 'approve':
        return void each('Approving', rows, (r) => client.approve(r.draft!.id, r.draft!.revision), (n) => `${plural(n)} ready to publish.`)
      case 'needsFixes':
        return void each('Sending back', rows, (r) => client.sendBack(r.draft!.id, note!), (n) => `${plural(n)} sent back to ${n === 1 ? 'its creator' : 'their creators'} with your note.`)
      case 'publishFree':
      case 'publishSale': {
        const free = a.id === 'publishFree'
        return void each('Publishing', rows, (r) => publish(r, free), (n) => `Published ${plural(n)} on ${viewer.stage}, ${free ? 'free for everyone' : 'for sale'}.`)
      }
      case 'takeDown':
        return void each('Taking down', rows, (r) => setDown(r, true), (n) => `Took down ${plural(n)}: no longer offered to new players. Anyone who has one keeps it.`)
      case 'restore':
        return void each('Restoring', rows, (r) => setDown(r, false), (n) => `${plural(n)} offered again.`)
      case 'sendOn':
        return void each(
          `Sending to ${viewer.promoteTo}`,
          rows,
          async (r) => void (await client.sendOn(r.draft!.id)),
          (n) => `Sent ${plural(n)} to ${viewer.promoteTo}. ${n === 1 ? 'It arrives' : 'They arrive'} in the ${viewer.promoteTo} studio as Ready to publish within a minute: publish ${n === 1 ? 'it' : 'them'} there.`,
        )
      case 'export':
        return void each(
          'Exporting',
          rows,
          async (r) => {
            const { pack } = await client.get(r.draft!.id)
            download(fileName(pack as Record<string, unknown>, r.title), `${JSON.stringify(pack, null, 2)}\n`)
          },
          (n) => `Exported ${plural(n)} to your downloads.`,
        )
      case 'delete':
        return void each('Deleting', rows, (r) => client.remove(r.draft!.id), (n) => `Deleted ${plural(n)}.`)
    }
  }

  const titleCell = (r: CampaignRow) =>
    r.draft ? (
      <button type="button" className="st-link" onClick={() => open(r)}>
        {r.title}
      </button>
    ) : (
      <span title="Published outside the studio: there's no draft here to open">{r.title}</span>
    )
  const common = {
    title: { key: 'title', label: 'Title', sort: (r: CampaignRow) => r.title.toLocaleLowerCase(), cell: titleCell },
    owner: { key: 'owner', label: 'Owner', sort: (r: CampaignRow) => `${OWNER_ORDER[r.owner]} ${r.ownerLabel.toLocaleLowerCase()}`, cell: (r: CampaignRow) => r.ownerLabel },
    status: { key: 'status', label: 'Status', sort: statusSort, cell: (r: CampaignRow) => <StatusPill row={r} /> },
  } satisfies Record<string, Column<CampaignRow>>
  function columnsFor(v: TableView): Column<CampaignRow>[] {
    if (v === 'workflow')
      return [
        common.title,
        common.owner,
        common.status,
        { key: 'problems', label: 'To fix', numeric: true, sort: (r) => r.draft?.problems ?? -1, cell: (r) => (r.draft?.problems ? r.draft.problems : '—') },
        { key: 'price', label: 'Price', sort: (r) => price(r), cell: (r) => price(r) },
        ...(viewer.admin
          ? [{ key: 'art', label: 'Art', sort: (r: CampaignRow) => art(r), cell: (r: CampaignRow) => art(r) }]
          : []),
        { key: 'edits', label: 'Saves', numeric: true, sort: (r) => r.draft?.revision ?? -1, cell: (r) => r.draft?.revision ?? '—' },
        { key: 'updated', label: 'Last saved', sort: (r) => r.updated, cell: (r) => shortTime(r.updated) },
      ]
    const s = (r: CampaignRow) => statsOf(r, byCampaign)
    const n = (x: number | null | undefined, suffix = '') => (x == null ? '—' : `${x}${suffix}`)
    return [
      common.title,
      common.owner,
      common.status,
      { key: 'started', label: 'Started', numeric: true, sort: (r) => s(r)?.started ?? -1, cell: (r) => n(s(r)?.started) },
      { key: 'finished', label: 'Finished', numeric: true, sort: (r) => s(r)?.finished ?? -1, cell: (r) => n(s(r)?.finished) },
      { key: 'completion', label: 'Completion', numeric: true, sort: (r) => completion(s(r)) ?? -1, cell: (r) => n(completion(s(r)), '%') },
      { key: 'pages', label: 'Pages played', numeric: true, sort: (r) => s(r)?.pages ?? -1, cell: (r) => n(s(r)?.pages) },
      { key: 'perRun', label: 'Pages per run', numeric: true, sort: (r) => pagesPerRun(s(r)) ?? -1, cell: (r) => n(pagesPerRun(s(r))) },
      { key: 'rating', label: 'Rating', numeric: true, sort: (r) => s(r)?.stars ?? -1, cell: (r) => (s(r)?.stars != null ? `${s(r)!.stars} ★ (${s(r)!.ratings})` : '—') },
      {
        key: 'trend',
        label: 'Trend',
        sort: (r) => {
          const t = trend(s(r)?.daily)
          return t === 'new' ? Number.MAX_SAFE_INTEGER : (t ?? Number.MIN_SAFE_INTEGER)
        },
        cell: (r) => <Trend daily={s(r)?.daily} />,
      },
      { key: 'published', label: 'Published', sort: (r) => published(r) ?? '', cell: (r) => (published(r) ? shortTime(published(r)!).slice(0, 10) : '—') },
    ]
  }
  const all = columnsFor(view)
  const columns = all.filter((c) => c.key === 'title' || !hidden[view].includes(c.key))
  const adminActions = actions.filter((a) => !['export', 'delete'].includes(a.id))
  const everyoneActions = actions.filter((a) => ['export', 'delete'].includes(a.id))
  const asked = actions.find((a) => a.id === asking)
  const nothingLive = view === 'monitoring' && !viewer.admin && !rows.some((r) => r.draft?.published)

  return (
    <section className="st-campaigns" aria-labelledby="st-campaigns-h">
      <h2 id="st-campaigns-h" className="st-visually-hidden">
        Campaigns
      </h2>
      <div className="st-viewbar">
        <div role="tablist" aria-label="Table view" className="st-segmented">
          {VIEWS.map(([v, label]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}>
              {label}
            </button>
          ))}
        </div>
        {view === 'monitoring' && (
          <label className="st-inline">
            Over the last{' '}
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {PERIODS.map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="st-spacer" />
        {list.creator !== false && (
          <button type="button" className="st-primary" onClick={() => setCreating(true)} aria-expanded={creating}>
            New campaign
          </button>
        )}
      </div>
      {creating && <NewCampaign client={client} onOpen={(id) => onOpen(id)} onCancel={() => setCreating(false)} />}

      <FilterBar rows={rows} filters={filters} counts={counts} onChange={changeFilters} />

      {run && (
        <output className="st-progress st-block">
          {run.label}… {run.done} of {run.total}
          <progress max={run.total} value={run.done} />
        </output>
      )}
      {outcome?.ok && <output className="st-ok st-block">{outcome.ok}</output>}
      {!!outcome?.failed.length && (
        <div role="alert" className="st-error">
          <p>Not done for {plural(outcome.failed.length)} (still ticked):</p>
          <ul>
            {outcome.failed.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}
      {view === 'monitoring' && statsError && (
        <p role="alert" className="st-error">
          {statsError}
        </p>
      )}
      {view === 'monitoring' && !loadStats && <p className="st-hint">Campaign numbers aren't switched on for this version of the site.</p>}
      {nothingLive && <p className="st-hint">Numbers appear once a campaign is published.</p>}
      <div className="st-toolbar" role="toolbar" aria-label="With the campaigns ticked">
        <output className="st-count">{picked.length ? `${picked.length} selected` : `${shown.length} of ${rows.length}`}</output>
        <div className="st-toolbar-actions">
          {adminActions.map((a) => (
            <ActionButton key={a.id} action={a} busy={!!run} onClick={() => (a.confirm ? setAsking(a.id) : act(a))} />
          ))}
          {adminActions.length > 0 && <span className="st-divider" aria-hidden="true" />}
          {everyoneActions.map((a) => (
            <ActionButton key={a.id} action={a} busy={!!run} onClick={() => (a.confirm ? setAsking(a.id) : act(a))} />
          ))}
        </div>
        <ColumnsMenu columns={all} hidden={hidden[view]} onToggle={toggleColumn} />
      </div>

      <SortTable
        label="Campaigns"
        rows={shown}
        columns={columns}
        rowKey={(r) => r.key}
        initial={SORT_AT_FIRST[view].key}
        newestFirst={DESCENDING_FIRST}
        sortBy={sort}
        onSort={setSort}
        selection={{ selected, onChange: setSelected, label: (r) => `Select ${r.title}`, allLabel: 'Select every campaign shown' }}
        empty={rows.length ? 'No campaigns match these filters.' : list.creator !== false ? 'No campaigns yet: start one with New campaign.' : 'Nothing here yet.'}
      />
      {view === 'monitoring' && (
        <p className="st-hint">Runs and pages are counted anonymously, by the campaign&apos;s published id. Trend compares pages played in the second half of the period with the first.</p>
      )}

      {asked?.id === 'needsFixes' && <NoteDialog rows={picked} busy={!!run} onCancel={() => setAsking(null)} onConfirm={(note) => act(asked, note)} />}
      {asked?.id === 'sendForReview' && <RightsDialog busy={!!run} onCancel={() => setAsking(null)} onConfirm={(aiArt) => act(asked, undefined, aiArt)} />}
      {asked && asked.id !== 'needsFixes' && asked.id !== 'sendForReview' && (
        <ConfirmDialog action={asked} rows={picked} viewer={viewer} busy={!!run} onCancel={() => setAsking(null)} onConfirm={() => act(asked)} />
      )}
    </section>
  )
}

const price = (r: CampaignRow) => {
  const free = r.catalog?.free ?? r.draft?.published?.free
  return free === undefined ? '—' : free ? 'Free' : 'For sale'
}
const art = (r: CampaignRow) => (!r.draft || r.draft.shared ? '—' : r.draft.rights?.aiArt === false ? 'Own art' : r.draft.rights?.aiArt ? 'AI art: free only' : r.draft.rights ? 'Not asked: free only' : '—')
const published = (r: CampaignRow) => r.draft?.published?.at ?? r.catalog?.updated

/** The lifecycle status as a coloured pill, with the review note and whether a version is live. */
function StatusPill({ row }: { row: CampaignRow }) {
  const d = row.draft
  const liveBehind = !!d?.published && row.status !== 'published' && row.status !== 'taken_down'
  return (
    <span className="st-status">
      <span className={`st-pill st-pill-${row.status}`}>{statusLabel(row)}</span>
      {row.status === 'needs_fixes' && d?.note && (
        <span className="st-pill-note" title={`Review note: ${d.note}`} aria-label={`Review note: ${d.note}`}>
          note
        </span>
      )}
      {d?.sentTo && (
        <span className={`st-pill-note ${d.sentTo.result === 'refused' ? 'st-pill-refused' : ''}`} title={sentLabel(d.sentTo).tip}>
          {sentLabel(d.sentTo).label}
        </span>
      )}
      {d?.sentFrom && (
        <span className="st-pill-note" title={`Sent from ${d.sentFrom.stage} ${shortTime(d.sentFrom.at)}${d.sentFrom.by ? ` by ${d.sentFrom.by}` : ''}`}>
          from {d.sentFrom.stage}
        </span>
      )}
      {liveBehind && (
        <span className="st-pill-note" title="A version of it is published; this is a newer one being written">
          live
        </span>
      )}
    </span>
  )
}

/** Pages played per day as a small line, with how the second half compares with the first. */
function Trend({ daily }: { daily?: number[] }) {
  const t = trend(daily)
  if (!daily?.length || t === null) return <span>—</span>
  const w = 72
  const h = 18
  const max = Math.max(1, ...daily)
  const step = daily.length > 1 ? w / (daily.length - 1) : 0
  const points = daily.map((n, i) => `${(i * step).toFixed(1)},${(h - 1 - (n / max) * (h - 2)).toFixed(1)}`).join(' ')
  const word = t === 'new' ? 'new' : `${t > 0 ? '▲' : t < 0 ? '▼' : '◆'} ${Math.abs(t)}%`
  const tone = t === 'new' || t > 0 ? 'st-up' : t < 0 ? 'st-down' : ''
  return (
    <span className="st-trend">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span className={tone}>{word}</span>
    </span>
  )
}

function ActionButton({ action, busy, onClick }: { action: Action; busy: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`st-small${action.danger ? ' st-danger' : ''}`} disabled={!action.enabled || busy} title={action.why ?? action.hint} onClick={onClick}>
      {action.label}
    </button>
  )
}

function FilterBar({ rows, filters, counts, onChange }: { rows: CampaignRow[]; filters: Filters; counts: Map<DraftStatus, number>; onChange: (f: Filters) => void }) {
  const owners = ownerChoices(rows)
  const active = filters.q || filters.statuses.length || filters.owner !== 'all'
  const toggle = (s: DraftStatus) => onChange({ ...filters, statuses: filters.statuses.includes(s) ? filters.statuses.filter((x) => x !== s) : [...filters.statuses, s] })
  return (
    <div className="st-filters">
      <input type="search" aria-label="Search campaigns" placeholder="Search title, owner or id" value={filters.q} onChange={(e) => onChange({ ...filters, q: e.target.value })} />
      <label className="st-inline">
        Owner{' '}
        <select value={owners.some(([v]) => v === filters.owner) ? filters.owner : 'all'} onChange={(e) => onChange({ ...filters, owner: e.target.value })}>
          {owners.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="st-status-chips">
        <legend className="st-visually-hidden">Status</legend>
        {DRAFT_STATUSES.map((s) => (
          <button key={s} type="button" className={`st-chip-toggle st-pill-${s}`} aria-pressed={filters.statuses.includes(s)} onClick={() => toggle(s)} disabled={!counts.get(s) && !filters.statuses.includes(s)}>
            {STATUS_LABELS[s]} <span className="st-chip-count">{counts.get(s) ?? 0}</span>
          </button>
        ))}
      </fieldset>
      {active && (
        <button type="button" className="st-link" onClick={() => onChange(NO_FILTERS)}>
          Clear filters
        </button>
      )}
    </div>
  )
}

function ColumnsMenu({ columns, hidden, onToggle }: { columns: Column<CampaignRow>[]; hidden: string[]; onToggle: (key: string, on: boolean) => void }) {
  return (
    <details className="st-columns">
      <summary>Columns</summary>
      <fieldset>
        <legend className="st-visually-hidden">Columns to show</legend>
        {columns.map((c) => (
          <label key={c.key} className="st-check">
            <input type="checkbox" checked={c.key === 'title' || !hidden.includes(c.key)} disabled={c.key === 'title'} onChange={(e) => onToggle(c.key, e.target.checked)} />
            {c.label}
          </label>
        ))}
      </fieldset>
    </details>
  )
}

function NewCampaign({ client, onOpen, onCancel }: { client: StudioClient; onOpen: (id: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  // Opened by its button: the title is what to type next.
  useEffect(() => input.current?.focus(), [])
  return (
    <form
      className="st-row st-new"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        setBusy(true)
        client.create(title.trim()).then(
          (r) => onOpen(r.draft.id),
          (err: Error) => (setError(err.message), setBusy(false)),
        )
      }}
    >
      <label>
        New campaign title <input ref={input} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
      </label>
      <button type="submit" className="st-primary" disabled={busy || !title.trim()}>
        Start a campaign
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
      {error && (
        <p role="alert" className="st-error">
          {error}
        </p>
      )}
    </form>
  )
}

/** A native modal dialog (Esc cancels, focus stays inside), opened as soon as it mounts. */
function Modal({ title, children, onCancel }: { title: string; children: ReactNode; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal?.()
  }, [])
  return (
    <dialog ref={ref} className="st-dialog" aria-labelledby={id} onClose={onCancel}>
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  )
}

const Titles = ({ rows }: { rows: CampaignRow[] }) => (
  <ul className="st-dialog-list">
    {rows.map((r) => (
      <li key={r.key}>
        {r.title} <span className="st-hint">({r.ownerLabel})</span>
      </li>
    ))}
  </ul>
)

function NoteDialog({ rows, busy, onConfirm, onCancel }: { rows: CampaignRow[]; busy: boolean; onConfirm: (note: string) => void; onCancel: () => void }) {
  const [note, setNote] = useState('')
  return (
    <Modal title="Needs fixes" onCancel={onCancel}>
      <p>Send {rows.length === 1 ? 'this campaign' : `these ${rows.length} campaigns`} back to {rows.length === 1 ? 'its creator' : 'their creators'}, with a note on what to fix. They&apos;ll send it again when it&apos;s done.</p>
      <Titles rows={rows} />
      <label className="st-field">
        Note for the creator
        <textarea rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="st-row st-dialog-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="st-primary" disabled={!note.trim() || busy} onClick={() => onConfirm(note.trim())}>
          Send back
        </button>
      </div>
    </Modal>
  )
}

function ConfirmDialog({ action, rows, viewer, busy, onConfirm, onCancel }: { action: Action; rows: CampaignRow[]; viewer: Viewer; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const other = viewer.stage === 'prod' ? 'dev' : 'prod'
  const publishing = action.id === 'publishFree' || action.id === 'publishSale'
  const warnings = confirmWarnings(action.id, rows, viewer)
  const text: Partial<Record<ActionId, string>> = {
    publishFree: `Publish on ${viewer.stage}, free for everyone. Each is checked again before it goes out.`,
    publishSale: `Publish on ${viewer.stage}, for sale. Each is checked again before it goes out.`,
    takeDown: 'Stop offering these to new players. Anyone with a run of one, or who bought it, keeps it. Nothing is deleted, and Restore offers it again.',
    delete: "Delete these drafts and their saved work. This can't be undone. Published campaigns stay published.",
    sendOn: `Copy these to the ${viewer.promoteTo} studio, with their pictures. Each arrives there as Ready to publish, so you publish it on ${viewer.promoteTo} after a last look. Sending one again replaces the copy there.`,
  }
  return (
    <Modal title={publishing ? `${action.label.replace(/…$/, '')} on ${viewer.stage}` : action.label.replace(/…$/, '')} onCancel={onCancel}>
      <p>{text[action.id]}</p>
      <Titles rows={rows} />
      {warnings.length > 0 && (
        <div className="st-note st-confirm-warn" role="note">
          {warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
      )}
      {publishing && viewer.promoteTo && <p className="st-hint">Once it&apos;s published here, Send to {viewer.promoteTo} copies it to the {viewer.promoteTo} studio.</p>}
      {publishing && !viewer.promoteTo && (
        <details className="st-hint">
          <summary>Publish on {other} too</summary>
          From the admin tool, or run:
          {rows.map((r) => r.draft && <code key={r.key} className="st-cmd">{publishCommand(r.draft, other, viewer.stage)}</code>)}
        </details>
      )}
      <div className="st-row st-dialog-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={action.danger ? 'st-danger' : 'st-primary'} disabled={busy} onClick={onConfirm}>
          {publishing ? `${action.label.replace(/…$/, '')} on ${viewer.stage}` : action.label.replace(/…$/, '')}
        </button>
      </div>
    </Modal>
  )
}
