import { useRef, useState } from 'react'
import { Modal } from './Modal'

export type ImportResult = 'done' | 'cancelled' | string

interface Props {
  /** Open the pasted code or file text. Resolves 'done', 'cancelled' (stay open) or an error message. */
  onImport: (text: string) => Promise<ImportResult>
  onClose: () => void
}

const MAX_FILE = 10 * 1024 * 1024

/** Paste a save code, or choose a code file or an older .json export. */
export function ImportDialog({ onImport, onClose }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const run = async (raw: string, source = '') => {
    if (!raw.trim()) {
      setError(source ? `${source} is empty. Choose a file that holds a save code, or an older .json export.` : 'Paste a save code first, or choose a file.')
      return
    }
    setBusy(true)
    setError('')
    let result: ImportResult
    try {
      result = await onImport(raw)
    } catch (e) {
      result = (e as Error).message || 'This save could not be opened.'
    }
    setBusy(false)
    if (result === 'done') onClose()
    else if (result !== 'cancelled') setError(source ? `${source}: ${result}` : result)
  }

  return (
    <Modal label="Import a save" onClose={onClose}>
      <label className="code-label">
        <span>Paste a save code</span>
        <textarea
          data-autofocus
          className="code-field"
          rows={4}
          value={text}
          placeholder="GQC2.…"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'import-error' : undefined}
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
        />
      </label>
      {error && (
        <p id="import-error" className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button className="primary" disabled={busy} onClick={() => run(text)}>
          Open this code
        </button>
        <button disabled={busy} onClick={() => file.current?.click()}>
          Choose a file
        </button>
        <button onClick={onClose}>Cancel</button>
      </div>
      <p className="muted small">A file can be a text file holding a save code, or an older .json export.</p>
      <input
        ref={file}
        type="file"
        accept=".txt,.json,text/plain,application/json"
        hidden
        aria-label="Save file"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const name = `“${f.name}”`
          if (f.size > MAX_FILE) {
            setError(`${name} is too large to be a save (over 10 MB). Choose the file you exported from GerdQuest Calendar.`)
            return
          }
          void f.text().then(
            (t) => run(t, name),
            () => setError(`${name} could not be read. Check that it is a text file, then choose it again.`),
          )
        }}
      />
    </Modal>
  )
}
