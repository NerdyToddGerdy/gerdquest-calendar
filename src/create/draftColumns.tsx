import type { CampaignStats } from '@gerdquest/api-types/analytics'
import type { DraftSummary } from '@gerdquest/api-types/studio'
import type { Column } from './SortTable'

// The columns of the creator page's draft tables (DraftTable.tsx).

/** One column of a draft table: how to show a draft, and how to sort by it. */
export type DraftColumn = Column<DraftSummary>

export const STATUS_LABEL: Record<DraftSummary['status'], string> = { draft: 'Draft', submitted: 'Sent for review', approved: 'Approved' }

/** "2026-12-14 09:30" in the reader's own time. */
export const shortTime = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** The columns most tables share; `title` opens the draft. */
export const COLUMNS = {
  title: (onOpen: (id: string) => void): DraftColumn => ({
    key: 'title',
    label: 'Title',
    sort: (d) => d.title.toLocaleLowerCase(),
    cell: (d) => (
      <button type="button" className="st-link" onClick={() => onOpen(d.id)}>
        {d.title}
      </button>
    ),
  }),
  owner: { key: 'owner', label: 'Owner', sort: (d) => (d.builtIn ? 'the game' : d.mine ? 'you' : (d.ownerEmail ?? '').toLocaleLowerCase()), cell: (d) => (d.builtIn ? 'The game' : d.mine ? 'You' : (d.ownerEmail ?? '—')) } satisfies DraftColumn,
  status: { key: 'status', label: 'Status', sort: (d) => (d.builtIn && d.revision === 0 ? 'As in the game' : STATUS_LABEL[d.status]) } satisfies DraftColumn,
  problems: { key: 'problems', label: 'To fix', sort: (d) => d.problems, cell: (d) => (d.problems ? d.problems : '—') } satisfies DraftColumn,
  edits: { key: 'edits', label: 'Saves', sort: (d) => d.revision } satisfies DraftColumn,
  updated: { key: 'updated', label: 'Last saved', sort: (d) => d.updated, cell: (d) => shortTime(d.updated) } satisfies DraftColumn,
}


/** Campaign totals by campaign id (the Admin tab's analytics, ADR 0012). */
export type StatsById = Map<string, CampaignStats>

/**
 * Analytics columns for admins: runs started, pages played and the mean
 * rating, over the days chosen. Counted by the campaign id the draft is
 * published under, so a draft never published shows nothing.
 */
export function statsColumns(stats: StatsById): DraftColumn[] {
  const of = (d: DraftSummary) => (d.campaignId ? stats.get(d.campaignId) : undefined)
  return [
    { key: 'started', label: 'Started', sort: (d) => of(d)?.started ?? -1, cell: (d) => of(d)?.started ?? '—' },
    { key: 'finished', label: 'Finished', sort: (d) => of(d)?.finished ?? -1, cell: (d) => of(d)?.finished ?? '—' },
    { key: 'pages', label: 'Pages played', sort: (d) => of(d)?.pages ?? -1, cell: (d) => of(d)?.pages ?? '—' },
    {
      key: 'rating',
      label: 'Rating',
      sort: (d) => of(d)?.stars ?? -1,
      cell: (d) => {
        const s = of(d)
        return s?.stars != null ? `${s.stars} ★ (${s.ratings})` : '—'
      },
    },
  ]
}

/** The stage this creator page talks to: the dev site is built with --mode development (.env.development). */
export const PAGE_STAGE: 'dev' | 'prod' = import.meta.env.MODE === 'production' ? 'prod' : 'dev'

/** The command that publishes an approved draft to a stage (or both), from the stage this creator page is on. */
export function publishCommand(d: Pick<DraftSummary, 'id' | 'rights'>, to: 'dev' | 'prod' | 'both', from: string): string {
  return `npm run studio:publish -- ${d.id}${d.rights?.aiArt === false ? '' : ' --free'} --stage ${from} --to ${to}`
}

