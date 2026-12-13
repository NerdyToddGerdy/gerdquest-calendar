// Small labelled form controls for the studio. Every control has a visible
// label tied to it, so the page works with a screen reader and keyboard.
import { useId, useState, type ReactNode } from 'react'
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

/** One item in a list editor, with a Remove button. */
export function Item({ title, onRemove, children }: { title: string; onRemove: () => void; children: ReactNode }) {
  return (
    <details className="st-item">
      <summary>
        <span>{title}</span>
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
