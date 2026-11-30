import { useEffect, useRef, useState } from 'react'
import { NOTES_MAX } from '@questender/engine/types'

interface Props {
  title: string
  text: string
  onSave: (text: string) => void
}

const SAVE_DELAY_MS = 500

/**
 * The player's own notes for one campaign run. Typing is kept locally and
 * saved shortly after you pause (and when you leave the page), so notes
 * travel with the campaign's save and its Export / Export all files.
 */
export function Notes({ title, text, onSave }: Props) {
  const [draft, setDraft] = useState(text)
  const [saved, setSaved] = useState(true)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<string | null>(null)
  const save = useRef(onSave)
  useEffect(() => {
    save.current = onSave
  })

  const flush = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    // Over-limit notes stay in the box for the player to shorten; they are never saved cut short.
    if (pending.current !== null && pending.current.length <= NOTES_MAX) {
      save.current(pending.current)
      pending.current = null
      setSaved(true)
    }
  }

  // Save anything still pending when the notes close or the tab changes.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (pending.current !== null && pending.current.length <= NOTES_MAX) save.current(pending.current)
    },
    [],
  )

  const over = draft.length - NOTES_MAX
  // Checked when you leave the box (not on every key); it clears as soon as you are back under the limit.
  const [checked, setChecked] = useState(false)
  const tooLong = over > 0 && checked

  const change = (value: string) => {
    setDraft(value)
    if (value.length <= NOTES_MAX) setChecked(false)
    setSaved(false)
    pending.current = value
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(flush, SAVE_DELAY_MS)
  }

  return (
    <article className="day notes">
      <header className="day-header">
        <h2>Notes</h2>
        <span className="muted small" aria-live="polite">
          {over > 0 ? 'Not saved' : saved ? 'Saved' : 'Saving…'}
        </span>
      </header>
      <label className="muted small" htmlFor="campaign-notes">
        Your own notes for {title}: clues, names, plans. They're saved with this campaign and included when you export it.
      </label>
      <textarea
        id="campaign-notes"
        className="notes-text"
        value={draft}
        onChange={(e) => change(e.target.value)}
        onBlur={() => {
          setChecked(true)
          flush()
        }}
        aria-invalid={tooLong ? true : undefined}
        aria-describedby={tooLong ? 'campaign-notes-error' : undefined}
        placeholder="Write anything you want to remember…"
        spellCheck
      />
      {tooLong && (
        <p id="campaign-notes-error" className="field-error" role="alert">
          Your notes are {over.toLocaleString()} character{over === 1 ? '' : 's'} over the {NOTES_MAX.toLocaleString()}-character limit, so the latest changes are not saved yet. Delete some text to save them.
        </p>
      )}
      <p className="muted small">
        {draft.trim() ? `${draft.trim().split(/\s+/).length} words` : 'Empty'}
        {draft.length > NOTES_MAX * 0.9 && over <= 0 && `. ${(NOTES_MAX - draft.length).toLocaleString()} characters left`}
      </p>
    </article>
  )
}
