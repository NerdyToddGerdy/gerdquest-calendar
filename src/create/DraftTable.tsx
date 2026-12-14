import { useState } from 'react'
import type { DraftSummary } from '@gerdquest/api-types/studio'
import type { DraftColumn } from './draftColumns'

/**
 * Drafts as a table. Every column header is a button that sorts by it, and
 * pressing it again reverses the order. Starts by last saved, newest first.
 */
export function DraftTable({ drafts, columns, label, initial = 'updated' }: { drafts: DraftSummary[]; columns: DraftColumn[]; label: string; initial?: string }) {
  const [by, setBy] = useState<{ key: string; up: boolean }>({ key: initial, up: initial !== 'updated' })
  const col = columns.find((c) => c.key === by.key) ?? columns[0]!
  const rows = [...drafts].sort((a, b) => {
    const x = col.sort(a)
    const y = col.sort(b)
    const n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
    return by.up ? n : -n
  })
  return (
    <div className="st-table-wrap">
      <table className="st-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" aria-sort={c.key === col.key ? (by.up ? 'ascending' : 'descending') : undefined}>
                <button type="button" onClick={() => setBy((s) => (s.key === c.key ? { key: c.key, up: !s.up } : { key: c.key, up: c.key !== 'updated' }))}>
                  {c.label}
                  <span aria-hidden="true">{c.key === col.key ? (by.up ? ' ▲' : ' ▼') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              {columns.map((c) => (
                <td key={c.key}>{c.cell ? c.cell(d) : c.sort(d)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
