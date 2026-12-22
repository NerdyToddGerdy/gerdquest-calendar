// Small labelled form controls for the studio. Every control has a visible
// label tied to it, so the page works with a screen reader and keyboard.
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { parseTags } from './tags'

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string, hintId?: string) => ReactNode }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className="st-field">
      <label htmlFor={id}>{label}</label>
      {children(id, hintId)}
      {hint && (
        <small id={hintId} className="st-hint">
          {hint}
        </small>
      )}
    </div>
  )
}

export function Text({ label, value, onChange, hint, placeholder }: { label: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  return <Field label={label} hint={hint}>{(id, h) => <input id={id} aria-describedby={h} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}</Field>
}

/**
 * A list of tags typed as words separated by commas. It keeps the text as
 * typed (so a comma or space being typed isn't swallowed) and only takes the
 * tags' text again when they change from outside, such as a JSON replace.
 */
export function Tags({ label, tags, onChange, hint }: { label: string; tags: readonly string[]; onChange: (tags: string[]) => void; hint?: string }) {
  const [text, setText] = useState(tags.join(', '))
  const [seen, setSeen] = useState(tags.join(','))
  const now = tags.join(',')
  if (now !== seen) {
    setSeen(now)
    if (parseTags(text).join(',') !== now) setText(tags.join(', '))
  }
  return (
    <Field label={label} hint={hint}>
      {(id, h) => (
        <input
          id={id}
          aria-describedby={h}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            onChange(parseTags(e.target.value))
          }}
        />
      )}
    </Field>
  )
}

/** A choice for a MultiSelect: [value, name], and an optional note shown beside the name. */
export type MultiOption = readonly [value: string, name: string, note?: string]

/**
 * A searchable multi-select: the chosen values as chips, and a box that
 * filters a dropdown of choices as you type. Arrow keys move through the
 * list, Enter picks or unpicks, Backspace in an empty box takes off the last
 * chip, and Escape closes it. With `create`, a word that isn't a choice yet
 * can be added too (Enter, or a comma); `create` tidies it, or says no with ''.
 */
export function MultiSelect({
  label,
  values,
  options,
  onChange,
  hint,
  create,
  empty = 'Nothing to pick yet.',
}: {
  label: string
  values: readonly string[]
  options: readonly MultiOption[]
  onChange: (values: string[]) => void
  hint?: string
  create?: (typed: string) => string
  empty?: string
}) {
  const id = useId()
  const listId = `${id}-list`
  const hintId = hint ? `${id}-hint` : undefined
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const chosen = new Set(values)
  const nameOf = (v: string) => options.find(([o]) => o === v)?.[1] ?? v
  const q = query.trim().toLowerCase()
  const shown = q ? options.filter(([v, name]) => v.toLowerCase().includes(q) || name.toLowerCase().includes(q)) : options
  const fresh = create && query.trim() ? create(query) : ''
  const canCreate = !!fresh && !options.some(([v]) => v === fresh) && !chosen.has(fresh)
  const rows: { value: string; name: string; note?: string; isNew?: boolean }[] = [
    ...shown.map(([value, name, note]) => ({ value, name, note })),
    ...(canCreate ? [{ value: fresh, name: `Add "${fresh}"`, isNew: true }] : []),
  ]
  const at = Math.min(active, Math.max(rows.length - 1, 0))
  const optionId = (i: number) => `${id}-opt-${i}`

  const toggle = (v: string) => {
    onChange(chosen.has(v) ? values.filter((x) => x !== v) : [...values, v])
    setQuery('')
    setActive(0)
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return setOpen(true)
      if (rows.length) setActive((at + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length)
    } else if (e.key === 'Enter') {
      if (!open || !rows.length) return
      e.preventDefault()
      toggle(rows[at]!.value)
    } else if (e.key === ',' && create) {
      e.preventDefault()
      if (fresh && !chosen.has(fresh)) toggle(fresh)
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault()
        setOpen(false)
      } else if (query) setQuery('')
    } else if (e.key === 'Backspace' && !query && values.length) {
      onChange(values.slice(0, -1))
    }
  }

  return (
    <div
      className="st-field st-multi"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <label htmlFor={id}>{label}</label>
      {values.length > 0 && (
        <ul className="st-chips" aria-label={`Chosen ${label.toLowerCase()}`}>
          {values.map((v) => (
            <li key={v} className="st-chip">
              <span>{nameOf(v)}</span>
              <button type="button" aria-label={`Remove ${nameOf(v)}`} onClick={() => onChange(values.filter((x) => x !== v))}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="st-multi-box">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && rows.length ? optionId(at) : undefined}
          aria-describedby={hintId}
          autoComplete="off"
          placeholder={create ? 'Search or add…' : 'Search…'}
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={onKey}
        />
        {open && (
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a searchable multi-select; <select multiple> can't filter as you type or show chips
          <div id={listId} role="listbox" aria-multiselectable="true" aria-label={`${label} choices`} className="st-multi-list">
            {rows.map((r, i) => (
              // Keyboard use goes through the box (aria-activedescendant), so the options only need clicks.
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- see above
              <div
                key={`${r.isNew ? 'new' : 'opt'}:${r.value}`}
                id={optionId(i)}
                tabIndex={-1}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an option of the searchable list; <option> only works inside <select>
                role="option"
                aria-selected={chosen.has(r.value)}
                className={i === at ? 'st-multi-active' : undefined}
                // Keep focus in the box, so the list stays open for the next pick.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => toggle(r.value)}
              >
                <span className="st-multi-tick" aria-hidden="true">
                  {chosen.has(r.value) ? '✓' : r.isNew ? '+' : ''}
                </span>
                {r.name}
                {r.note && <small className="st-hint"> {r.note}</small>}
              </div>
            ))}
            {rows.length === 0 && <p className="st-hint st-multi-none">{options.length ? 'No matches.' : empty}</p>}
          </div>
        )}
      </div>
      {hint && (
        <small id={hintId} className="st-hint">
          {hint}
        </small>
      )}
    </div>
  )
}

export function Area({ label, value, onChange, hint, rows = 4 }: { label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number }) {
  return <Field label={label} hint={hint}>{(id, h) => <textarea id={id} aria-describedby={h} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />}</Field>
}

export function Num({ label, value, onChange, min, max, hint }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      {(id, h) => (
        <input
          id={id}
          aria-describedby={h}
          type="number"
          inputMode="numeric"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value === '' ? 0 : Math.trunc(Number(e.target.value)))}
        />
      )}
    </Field>
  )
}

export function Pick<T extends string>({ label, value, options, onChange, hint }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      {(id, h) => (
        <select id={id} aria-describedby={h} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="st-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  )
}

/** A list editor's frame: a heading, the items, and an Add button. */
export function ListBox({ title, addLabel, onAdd, children }: { title: string; addLabel: string; onAdd: () => void; children: ReactNode }) {
  return (
    <section className="st-list">
      <div className="st-list-head">
        <h3>{title}</h3>
        <button type="button" onClick={onAdd}>
          {addLabel}
        </button>
      </div>
      {children}
    </section>
  )
}

/**
 * One item in a list editor, with a Remove button. `meta` is a line under the
 * title so the item can be told apart while it's closed; `thumb` is its
 * picture, shown small beside the title.
 */
export function Item({ title, meta, thumb, onRemove, children }: { title: string; meta?: ReactNode; thumb?: string | null; onRemove: () => void; children: ReactNode }) {
  return (
    <details className="st-item">
      <summary>
        {thumb !== undefined && <span className="st-item-thumb" aria-hidden="true">{thumb && <img src={thumb} alt="" />}</span>}
        <span className="st-item-name">
          <span>{title}</span>
          {meta && <small className="st-item-meta">{meta}</small>}
        </span>
      </summary>
      <div className="st-item-body">
        {children}
        <button type="button" className="st-danger" onClick={onRemove}>
          Remove {title}
        </button>
      </div>
    </details>
  )
}
