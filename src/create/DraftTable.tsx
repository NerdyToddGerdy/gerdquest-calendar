import type { DraftSummary } from '@gerdquest/api-types/studio'
import type { DraftColumn } from './draftColumns'
import { SortTable } from './SortTable'

/** Drafts as a sortable table. Starts by last saved, newest first. */
export function DraftTable({ drafts, columns, label, initial = 'updated' }: { drafts: DraftSummary[]; columns: DraftColumn[]; label: string; initial?: string }) {
  return <SortTable rows={drafts} columns={columns} label={label} rowKey={(d) => d.id} initial={initial} />
}
