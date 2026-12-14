import { useState, type ReactNode } from 'react'

/** One column of a sortable table: how to show a row, and how to sort by it. */
export interface Column<T> {
  key: string
  label: string
  /** What the column sorts by. */
  sort: (row: T) => string | number
  /** What the cell shows (default: the sort value). */
  cell?: (row: T) => ReactNode
}

/**
 * Rows as a table. Every column header is a button that sorts by it, and
 * pressing it again reverses the order. `newestFirst` columns (times) start
 * descending; the rest ascending.
 */
export function SortTable<T>({ rows, columns, label, rowKey, initial, newestFirst = ['updated'] }: { rows: T[]; columns: Column<T>[]; label: string; rowKey: (row: T) => string; initial: string; newestFirst?: string[] }) {
  const down = (key: string) => newestFirst.includes(key)
  const [by, setBy] = useState<{ key: string; up: boolean }>({ key: initial, up: !down(initial) })
  const col = columns.find((c) => c.key === by.key) ?? columns[0]!
  const sorted = [...rows].sort((a, b) => {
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
                <button type="button" onClick={() => setBy((s) => (s.key === c.key ? { key: c.key, up: !s.up } : { key: c.key, up: !down(c.key) }))}>
                  {c.label}
                  <span aria-hidden="true">{c.key === col.key ? (by.up ? ' ▲' : ' ▼') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => (
                <td key={c.key}>{c.cell ? c.cell(r) : c.sort(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
