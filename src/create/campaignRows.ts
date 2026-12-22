import type { CampaignStats } from '@gerdquest/api-types/analytics'
import type { PublishedCampaign } from '@gerdquest/api-types/commerce'
import { APPROVABLE, paidPublishProblem, RETURNABLE, SENDABLE, STATUS_LABELS, STATUS_ORDER, type DraftStatus, type DraftSummary } from '@gerdquest/api-types/studio'

// The campaign studio's one table (CampaignTable.tsx): every campaign the
// viewer can see, as rows with a lifecycle status, who owns it, and what can be
// done with a selection of them. Pure, so it is tested without a browser.

/** Who a row belongs to, from the viewer's side. */
export type OwnerKind = 'you' | 'game' | 'shared' | 'other' | 'none'

/** One row: a studio draft, or (admins) a published campaign with no draft here. */
export interface CampaignRow {
  /** The draft id, or `live:<campaignId>` for a catalog-only row. */
  key: string
  draft?: DraftSummary
  /** The commerce catalog's entry for it (admins only). */
  catalog?: PublishedCampaign
  title: string
  status: DraftStatus
  owner: OwnerKind
  /** "You", "The game", "Shared with you", the creator's email, or "—". */
  ownerLabel: string
  /** The id it is published (and counted) under, when known. */
  campaignId?: string
  updated: string
}

/** What the viewer may do in the studio (from the draft list). */
export interface Viewer {
  admin: boolean
  /** The stage this page publishes to (dev or prod). */
  stage: string
  /** The stage a published campaign can be sent on to (dev's studio sends to prod's); none on prod. */
  promoteTo?: string
}

const ownerOf = (d: DraftSummary): [OwnerKind, string] =>
  d.shared
    ? ['shared', 'Shared with you']
    : // A built-in is the game's until an account owns it (studio:adopt); then it reads like any other campaign.
      d.builtIn && d.mine !== true && !d.ownerEmail
      ? ['game', 'The game']
      : d.mine !== false
        ? ['you', 'You']
        : ['other', d.ownerEmail ?? 'Another creator']

/**
 * Every draft as a row, plus (for admins) each catalog entry no draft matches.
 * The catalog has the last word on whether a published campaign is offered.
 */
export function campaignRows(drafts: DraftSummary[], catalog: PublishedCampaign[] = []): CampaignRow[] {
  const live = new Map(catalog.map((c) => [c.campaignId, c]))
  const matched = new Set<string>()
  const rows: CampaignRow[] = drafts.map((d) => {
    const campaignId = d.published?.campaignId ?? d.campaignId
    const c = campaignId ? live.get(campaignId) : undefined
    if (c) matched.add(c.campaignId)
    let status = d.status
    if (c && (status === 'published' || status === 'taken_down')) status = c.archived ? 'taken_down' : 'published'
    const [owner, ownerLabel] = ownerOf(d)
    return { key: d.id, draft: d, ...(c ? { catalog: c } : {}), title: d.title, status, owner, ownerLabel, ...(campaignId ? { campaignId } : {}), updated: d.updated }
  })
  for (const c of catalog) {
    if (matched.has(c.campaignId)) continue
    rows.push({ key: `live:${c.campaignId}`, catalog: c, title: c.title, status: c.archived ? 'taken_down' : 'published', owner: 'none', ownerLabel: '—', campaignId: c.campaignId, updated: c.updated })
  }
  return rows
}

/** The status as shown: a built-in nobody has changed yet is "As in the game". */
export const statusLabel = (r: CampaignRow) => (r.draft?.builtIn && r.draft.revision === 0 && r.status === 'draft' ? 'As in the game' : STATUS_LABELS[r.status])

/** Sorts by lifecycle, then by label (so "As in the game" sits with Draft). */
export const statusSort = (r: CampaignRow) => `${STATUS_ORDER[r.status]} ${statusLabel(r)}`

// ---------- Filters ----------

/** `all`, `you`, `game`, `shared`, `none`, or `email:<address>`. */
export type OwnerFilter = string

export interface Filters {
  q: string
  /** Empty: every status. */
  statuses: DraftStatus[]
  owner: OwnerFilter
}

export const NO_FILTERS: Filters = { q: '', statuses: [], owner: 'all' }

/** The owner choices that apply to these rows, in a fixed order, then each creator by email. */
export function ownerChoices(rows: CampaignRow[]): [OwnerFilter, string][] {
  const kinds: [OwnerKind, string][] = [
    ['you', 'You'],
    ['game', 'The game'],
    ['shared', 'Shared with you'],
    ['none', 'Published outside the studio'],
  ]
  const present = new Set(rows.map((r) => r.owner))
  const emails = [...new Set(rows.filter((r) => r.owner === 'other').map((r) => r.ownerLabel))].sort((a, b) => a.localeCompare(b))
  return [['all', 'Everyone'], ...kinds.filter(([k]) => present.has(k)), ...emails.map((e): [string, string] => [`email:${e}`, e])]
}

const matchesOwner = (r: CampaignRow, owner: OwnerFilter) => owner === 'all' || (owner.startsWith('email:') ? r.owner === 'other' && r.ownerLabel === owner.slice(6) : r.owner === owner)

/** The rows the filters let through. The search matches title, owner and campaign id. */
export function filterRows(rows: CampaignRow[], f: Filters): CampaignRow[] {
  const q = f.q.trim().toLocaleLowerCase()
  return rows.filter(
    (r) =>
      (!f.statuses.length || f.statuses.includes(r.status)) &&
      matchesOwner(r, f.owner) &&
      (!q || [r.title, r.ownerLabel, r.campaignId ?? ''].some((s) => s.toLocaleLowerCase().includes(q))),
  )
}

/** How many rows have each status (for the status chips), after the other filters. */
export function statusCounts(rows: CampaignRow[], f: Filters): Map<DraftStatus, number> {
  const out = new Map<DraftStatus, number>()
  for (const r of filterRows(rows, { ...f, statuses: [] })) out.set(r.status, (out.get(r.status) ?? 0) + 1)
  return out
}

// ---------- Actions on a selection ----------

export type ActionId = 'sendForReview' | 'startReview' | 'approve' | 'needsFixes' | 'publishFree' | 'publishSale' | 'takeDown' | 'restore' | 'sendOn' | 'export' | 'delete'

export interface Action {
  id: ActionId
  label: string
  enabled: boolean
  /** Why it can't be done (shown as the button's tooltip). */
  why?: string
  /** Asks for confirmation or a note before it runs. */
  confirm?: boolean
  danger?: boolean
  /** What it does, when that needs saying (the button's tooltip when it's enabled). */
  hint?: string
}

/** The live campaign id of a row: what to archive or restore. */
export const liveId = (r: CampaignRow) => r.catalog?.campaignId ?? r.draft?.published?.campaignId

const ADMIN_ACTIONS: ActionId[] = ['sendForReview', 'startReview', 'approve', 'needsFixes', 'publishFree', 'publishSale', 'takeDown', 'restore', 'sendOn']

/**
 * The toolbar's buttons for these selected rows. Admin-only actions aren't
 * offered to anyone else. Each is enabled only when it applies to every row
 * selected; otherwise `why` names the first row it doesn't apply to.
 */
export function actionsFor(selected: CampaignRow[], viewer: Viewer): Action[] {
  const all = (label: string, test: (r: CampaignRow) => string | null, extra: Partial<Action> = {}): Omit<Action, 'id'> => {
    if (!selected.length) return { label, enabled: false, why: 'Select campaigns first', ...extra }
    for (const r of selected) {
      const no = test(r)
      if (no) return { label, enabled: false, why: `"${r.title}" ${no}`, ...extra }
    }
    return { label, enabled: true, ...extra }
  }
  const isDraft = (r: CampaignRow) => (r.draft && !r.draft.shared ? null : "isn't a studio draft you can change")
  const status = (ok: readonly DraftStatus[], what: string) => (r: CampaignRow) => isDraft(r) ?? (ok.includes(r.status) ? null : `is ${statusLabel(r).toLowerCase()}, not ${what}`)
  const publishable = (r: CampaignRow) => status(['approved'], 'ready to publish')(r) ?? (r.draft?.builtIn ? 'ships with the game (ADR 0011)' : null)
  const actions: Record<ActionId, Omit<Action, 'id'>> = {
    // For a creator's own campaign this is Check and send; admins can send several at once (as Needs review).
    sendForReview: all(
      'Send for review…',
      (r) => status(SENDABLE, 'a draft')(r) ?? (r.draft?.problems ? `has ${r.draft.problems} problem${r.draft.problems === 1 ? '' : 's'} to fix first` : null),
      { confirm: true, hint: 'Put them in Needs review, with your rights confirmation' },
    ),
    startReview: all('Start review', status(['submitted'], 'waiting for review')),
    approve: all('Approve', status(APPROVABLE, 'in review')),
    needsFixes: all('Needs fixes…', status(RETURNABLE, 'in review'), { confirm: true }),
    publishFree: all('Publish free…', publishable, { confirm: true, hint: `Publish on ${viewer.stage}, free for everyone` }),
    publishSale: all('Publish for sale…', (r) => publishable(r) ?? (paidPublishProblem(r.draft?.rights) ? 'may only be published free' : null), { confirm: true, hint: `Publish on ${viewer.stage}, for sale` }),
    takeDown: all('Take down…', (r) => (r.status === 'published' && liveId(r) ? null : `is ${statusLabel(r).toLowerCase()}, not published`), { confirm: true, danger: true }),
    restore: all('Restore', (r) => (r.status === 'taken_down' && liveId(r) ? null : `is ${statusLabel(r).toLowerCase()}, not taken down`)),
    // Only what's live here goes on: it arrives in the next stage's studio ready to publish.
    sendOn: all(
      `Send to ${viewer.promoteTo ?? 'the next stage'}…`,
      (r) => isDraft(r) ?? (r.draft?.builtIn ? 'ships with the game' : r.status === 'published' ? null : `is ${statusLabel(r).toLowerCase()}, not published here`),
      { confirm: true, hint: `Copy to the ${viewer.promoteTo} studio, ready to publish there` },
    ),
    export: all('Export JSON', (r) => (r.draft ? null : 'has no studio draft to export')),
    delete: all(
      'Delete…',
      (r) => (!r.draft || r.draft.shared ? "isn't yours to delete" : r.draft.builtIn ? 'ships with the game and stays in the studio' : !viewer.admin && r.draft.mine === false ? "isn't yours to delete" : null),
      { confirm: true, danger: true },
    ),
  }
  const ids = (Object.keys(actions) as ActionId[]).filter((id) => (viewer.admin || !ADMIN_ACTIONS.includes(id)) && (id !== 'sendOn' || !!viewer.promoteTo))
  return ids.map((id) => ({ id, ...actions[id] }))
}

// ---------- Monitoring ----------

/** A row's numbers, by the campaign id it is counted under. */
export const statsOf = (r: CampaignRow, stats: Map<string, CampaignStats>) => (r.campaignId ? stats.get(r.campaignId) : undefined) ?? (r.draft?.builtIn ? stats.get(r.draft.builtIn) : undefined)

/** Finished ÷ started, as a whole percentage; null with no runs started. */
export const completion = (s: CampaignStats | undefined) => (s && s.started ? Math.round((s.finished / s.started) * 100) : null)

/** Pages played per run started, to one decimal; null with no runs started. */
export const pagesPerRun = (s: CampaignStats | undefined) => (s && s.started ? Math.round((s.pages / s.started) * 10) / 10 : null)

/**
 * How the second half of the period compares with the first, in pages played:
 * a whole percentage, `new` when the first half had none, null with no pages.
 */
export function trend(daily: number[] | undefined): number | 'new' | null {
  if (!daily?.length) return null
  const half = Math.floor(daily.length / 2)
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
  // Halves of equal length: with an odd number of days the oldest is left out.
  const before = sum(daily.slice(daily.length - 2 * half, daily.length - half))
  const after = sum(daily.slice(daily.length - half))
  if (!before && !after) return null
  if (!before) return 'new'
  return Math.round(((after - before) / before) * 100)
}

/**
 * What the confirm dialog warns about before an action replaces something:
 * publishing a campaign that's already live on this stage, or sending one on
 * that was sent before. One line per row it applies to.
 */
export function confirmWarnings(id: ActionId, rows: CampaignRow[], viewer: Viewer): string[] {
  const day = (iso: string) => iso.slice(0, 10)
  if (id === 'publishFree' || id === 'publishSale') {
    return rows.flatMap((r) => {
      const live = r.catalog
      if (!live || live.archived) return []
      return [`${r.title} is live on ${viewer.stage} (since ${day(live.updated)}): publishing replaces that version for new players.`]
    })
  }
  if (id === 'sendOn') {
    return rows.flatMap((r) => {
      const sent = r.draft?.sentTo
      if (!sent) return []
      const then = `${r.title} was sent to ${sent.stage} on ${day(sent.at)}`
      if (sent.result === 'refused') return [`${then} and refused there (${sent.reason ?? 'no reason given'}): fix that first, or it's refused again.`]
      return [`${then}: sending again replaces that copy. If it's published on ${sent.stage}, the live version stays until it's published again there.`]
    })
  }
  return []
}

/** A short line for a row's "sent to" marker, and its longer tip. */
export function sentLabel(sent: NonNullable<DraftSummary['sentTo']>): { label: string; tip: string } {
  const when = `Sent to ${sent.stage} ${sent.at.slice(0, 16).replace('T', ' ')}${sent.by ? ` by ${sent.by}` : ''}`
  switch (sent.result) {
    case 'ready':
      return { label: `ready on ${sent.stage}`, tip: `${when}. It's waiting there as Ready to publish.` }
    case 'needs_fixes':
      return { label: `fixes on ${sent.stage}`, tip: `${when}. It arrived as Needs fixes: ${sent.reason ?? 'see it there'}.` }
    case 'refused':
      return { label: `refused by ${sent.stage}`, tip: `${when}. ${sent.stage} refused it: ${sent.reason ?? 'no reason given'}.` }
    default:
      return { label: `sent to ${sent.stage}`, tip: `${when}. No answer from ${sent.stage} yet: it usually arrives within a minute.` }
  }
}
