// The Campaign JSON section's editor (CodeMirror 6), loaded only when that
// section opens. Built to work on a phone: a toolbar for the characters a
// phone keyboard hides ({ } [ ] " : ,), indenting, undo, find, formatting,
// folding and jumping to the next error, plus a full-screen mode. Its buttons
// never take the focus, so the keyboard stays up while you tap them.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { basicSetup } from 'codemirror'
import { indentLess, indentMore, redo, undo } from '@codemirror/commands'
import { json, jsonParseLinter } from '@codemirror/lang-json'
import { foldAll, unfoldAll } from '@codemirror/language'
import { linter, lintGutter, nextDiagnostic, type Diagnostic } from '@codemirror/lint'
import { openSearchPanel } from '@codemirror/search'
import { Compartment, EditorState, StateEffect } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { jsonStatus } from './jsonText'

export interface JsonEditorProps {
  value: string
  onChange: (text: string) => void
  readOnly: boolean
  label: string
  /** The campaign's problems, placed in the text: marked on their lines and in the gutter. */
  marks?: EditorMark[]
  /** Move the cursor here and show it (a new object each time, so the same place can be picked twice). */
  jump?: { at: number } | null
}

export interface EditorMark {
  from: number
  to: number
  message: string
}

const theme = EditorView.theme({
  '&': { color: 'var(--ink)', backgroundColor: 'var(--panel)', height: '100%', fontSize: '14px' },
  '.cm-content': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', caretColor: 'var(--ink)' },
  '.cm-gutters': { backgroundColor: 'var(--panel)', color: 'var(--muted, #888)', borderRight: '1px solid var(--line)' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'rgb(127 127 127 / 0.12)' },
  '&.cm-focused .cm-cursor': { borderLeftColor: 'var(--ink)' },
  '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--ink)' },
  '.cm-scroller': { overflow: 'auto' },
})

/** Sent when the section's problem list changes, so the campaign checks run again. */
const recheck = StateEffect.define<null>()

/** Runs an editor command or change, and keeps the focus (and a phone's keyboard) in the editor. */
function Tool({ label, title, onRun, disabled }: { label: ReactNode; title: string; onRun: () => void; disabled?: boolean }) {
  return (
    <button type="button" title={title} aria-label={title} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onRun}>
      {label}
    </button>
  )
}

export default function JsonEditor({ value, onChange, readOnly, label, marks = [], jump = null }: JsonEditorProps) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const wrapping = useRef(new Compartment())
  const editable = useRef(new Compartment())
  const changed = useRef(onChange)
  const placed = useRef(marks)
  const [wrap, setWrap] = useState(true)
  const [full, setFull] = useState(false)
  const [cursor, setCursor] = useState({ line: 1, col: 1 })
  const [status, setStatus] = useState(() => jsonStatus(value))

  useEffect(() => {
    changed.current = onChange
  })

  // One editor for the component's life; later values arrive through the effect below.
  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          json(),
          linter(jsonParseLinter(), { delay: 400 }),
          // The campaign checks, worked out by the section; only those that still fit the text.
          linter(
            (v): Diagnostic[] =>
              placed.current.filter((m) => m.to <= v.state.doc.length).map((m) => ({ from: m.from, to: m.to, severity: 'warning', source: 'Campaign check', message: m.message })),
            { delay: 0, needsRefresh: (u) => u.transactions.some((t) => t.effects.some((e) => e.is(recheck))) },
          ),
          lintGutter(),
          theme,
          EditorState.tabSize.of(2),
          wrapping.current.of(EditorView.lineWrapping),
          editable.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
          EditorView.contentAttributes.of({ 'aria-label': label, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) {
              const text = u.state.doc.toString()
              setStatus(jsonStatus(text))
              changed.current(text)
            }
            if (u.docChanged || u.selectionSet) {
              const head = u.state.selection.main.head
              const line = u.state.doc.lineAt(head)
              setCursor({ line: line.number, col: head - line.from + 1 })
            }
          }),
        ],
      }),
    })
    view.current = v
    return () => v.destroy()
    // Created once; value, readOnly and label changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
      setStatus(jsonStatus(value))
    }
  }, [value])

  useEffect(() => {
    placed.current = marks
    view.current?.dispatch({ effects: recheck.of(null) })
  }, [marks])

  useEffect(() => {
    const v = view.current
    if (!v || !jump) return
    const at = Math.min(jump.at, v.state.doc.length)
    v.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'center' }) })
    v.focus()
  }, [jump])

  useEffect(() => {
    view.current?.dispatch({ effects: editable.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]) })
  }, [readOnly])

  useEffect(() => {
    view.current?.dispatch({ effects: wrapping.current.reconfigure(wrap ? EditorView.lineWrapping : []) })
  }, [wrap])

  // Full screen: Escape leaves it, and the page behind doesn't scroll.
  useEffect(() => {
    if (!full) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.cm-search') && setFull(false)
    addEventListener('keydown', esc)
    document.documentElement.classList.add('st-no-scroll')
    view.current?.requestMeasure()
    return () => {
      removeEventListener('keydown', esc)
      document.documentElement.classList.remove('st-no-scroll')
    }
  }, [full])

  const run = (cmd: (v: EditorView) => boolean | void) => () => {
    const v = view.current
    if (!v) return
    cmd(v)
    v.focus()
  }
  /** Types `open` (and `close` after the cursor, around any selection). */
  const insert = (open: string, close = '') =>
    run((v) => {
      const r = v.state.selection.main
      const inner = v.state.sliceDoc(r.from, r.to)
      v.dispatch({ changes: { from: r.from, to: r.to, insert: open + inner + close }, selection: { anchor: r.from + open.length, head: r.from + open.length + inner.length }, scrollIntoView: true, userEvent: 'input.type' })
    })
  const format = run((v) => {
    try {
      const pretty = JSON.stringify(JSON.parse(v.state.doc.toString()), null, 2) + '\n'
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: pretty }, userEvent: 'input.format' })
    } catch {
      nextDiagnostic(v)
    }
  })

  return (
    <section className={`st-json-ide${full ? ' st-json-full' : ''}`} aria-label={`${label} editor`}>
      <div className="st-json-tools" role="toolbar" aria-label="Editing tools">
        {!readOnly && (
          <>
            <Tool label="{ }" title="Insert braces" onRun={insert('{', '}')} />
            <Tool label="[ ]" title="Insert brackets" onRun={insert('[', ']')} />
            <Tool label={'" "'} title="Insert quotes" onRun={insert('"', '"')} />
            <Tool label=":" title="Insert a colon" onRun={insert(': ')} />
            <Tool label="," title="Insert a comma" onRun={insert(',')} />
            <Tool label="⇥" title="Indent" onRun={run(indentMore)} />
            <Tool label="⇤" title="Outdent" onRun={run(indentLess)} />
            <Tool label="↶" title="Undo" onRun={run(undo)} />
            <Tool label="↷" title="Redo" onRun={run(redo)} />
            <Tool label="Format" title="Format the JSON" onRun={format} />
          </>
        )}
        <Tool label="Find" title="Find (and replace)" onRun={run(openSearchPanel)} />
        <Tool label="Next problem" title="Go to the next problem" onRun={run(nextDiagnostic)} disabled={status.ok && marks.length === 0} />
        <Tool label="Fold" title="Fold everything" onRun={run(foldAll)} />
        <Tool label="Unfold" title="Unfold everything" onRun={run(unfoldAll)} />
        <Tool label={wrap ? 'No wrap' : 'Wrap'} title={wrap ? 'Stop wrapping long lines' : 'Wrap long lines'} onRun={() => setWrap((w) => !w)} />
        <Tool label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Edit full screen'} onRun={() => setFull((f) => !f)} />
      </div>
      <div ref={host} className="st-json-host" />
      <output className="st-json-status">
        Line {cursor.line}, column {cursor.col} · {status.ok ? 'Valid JSON' : `Not valid JSON yet: ${status.error}`}
      </output>
    </section>
  )
}
