import { useState, type ReactNode } from 'react'

/** One column of a sortable table: how to show a row, and how to sort by it. */
export interface Column<T> {
  key: string
  label: string
  /** What the column sorts by. */
  sort: (row: T) => string | number
  /** What the cell shows (default: the sort value). */
  cell?: (row: T) => ReactNode
  /** Right-aligned (numbers). */
  numeric?: boolean
}

/** Which column the rows are sorted by, and which way. */
export interface SortBy {
  key: string
  up: boolean
}

/** Rows that can be ticked: the table adds a checkbox column, and one in the header for every row shown. */
export interface Selection<T> {
  selected: ReadonlySet<string>
  onChange: (next: Set<string>) => void
  /** What each row's checkbox is called (for screen readers). */
  label: (row: T) => string
  /** What the header's checkbox is called. */
  allLabel?: string
}

/**
 * Rows as a table. Every column header is a button that sorts by it, and
 * pressing it again reverses the order. `newestFirst` columns (times) start
 * descending; the rest ascending. Sorting is the table's own unless `sortBy`
 * and `onSort` are given. With `selection`, each row has a checkbox.
 */
export function SortTable<T>({
  rows,
  columns,
  label,
  rowKey,
  initial,
  newestFirst = ['updated'],
  sortBy,
  onSort,
  selection,
  empty,
}: {
  rows: T[]
  columns: Column<T>[]
  label: string
  rowKey: (row: T) => string
  initial: string
  newestFirst?: string[]
  sortBy?: SortBy
  onSort?: (by: SortBy) => void
  selection?: Selection<T>
  /** Shown in the body when there are no rows. */
  empty?: ReactNode
}) {
  const down = (key: string) => newestFirst.includes(key)
  const [own, setOwn] = useState<SortBy>({ key: initial, up: !down(initial) })
  const by = sortBy ?? own
  const setBy = (next: SortBy) => (onSort ? onSort(next) : setOwn(next))
  const col = columns.find((c) => c.key === by.key) ?? columns[0]!
  const sorted = [...rows].sort((a, b) => {
    const x = col.sort(a)
    const y = col.sort(b)
    const n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
    return by.up ? n : -n
  })
  const keys = rows.map(rowKey)
  const ticked = selection ? keys.filter((k) => selection.selected.has(k)).length : 0
  const toggle = (key: string, on: boolean) => {
    if (!selection) return
    const next = new Set(selection.selected)
    if (on) next.add(key)
    else next.delete(key)
    selection.onChange(next)
  }
  return (
    <div className="st-table-wrap">
      <table className="st-table" aria-label={label}>
        <thead>
          <tr>
            {selection && (
              <th scope="col" className="st-select">
                <input
                  type="checkbox"
                  aria-label={selection.allLabel ?? 'Select every row shown'}
                  checked={keys.length > 0 && ticked === keys.length}
                  ref={(el) => {
                    if (el) el.indeterminate = ticked > 0 && ticked < keys.length
                  }}
                  disabled={!keys.length}
                  onChange={(e) => selection.onChange(e.target.checked ? new Set([...selection.selected, ...keys]) : new Set([...selection.selected].filter((k) => !keys.includes(k))))}
                />
              </th>
            )}
            {columns.map((c) => (
              <th key={c.key} scope="col" className={c.numeric ? 'st-num' : undefined} aria-sort={c.key === col.key ? (by.up ? 'ascending' : 'descending') : undefined}>
                <button type="button" onClick={() => setBy(by.key === c.key ? { key: c.key, up: !by.up } : { key: c.key, up: !down(c.key) })}>
                  {c.label}
                  <span aria-hidden="true">{c.key === col.key ? (by.up ? ' ▲' : ' ▼') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 && empty ? (
            <tr>
              <td colSpan={columns.length + (selection ? 1 : 0)} className="st-empty">
                {empty}
              </td>
            </tr>
          ) : (
            sorted.map((r) => {
              const k = rowKey(r)
              const on = !!selection?.selected.has(k)
              return (
                <tr key={k} className={on ? 'st-selected' : undefined}>
                  {selection && (
                    <td className="st-select">
                      <input type="checkbox" aria-label={selection.label(r)} checked={on} onChange={(e) => toggle(k, e.target.checked)} />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={c.numeric ? 'st-num' : undefined}>
                      {c.cell ? c.cell(r) : c.sort(r)}
                    </td>
                  ))}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
