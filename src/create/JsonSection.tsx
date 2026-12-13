import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import template from './campaign-template.json'
import type { EditorMark } from './JsonEditor'
import { locate, problemPath } from './jsonLocate'
import { jsonStatus, prettyJson } from './jsonText'
import { packFromJson, slug, templateFor, toSaved, type DraftPack } from './model'
import type { PackCheckRequest, PackCheckResult } from './packCheck.worker'
import { friendly } from './words'

// CodeMirror is big: it loads when this section first opens, never with the page.
const JsonEditor = lazy(() => import('./JsonEditor'))

const EDITOR_LABEL = 'Campaign JSON'

/** Save text as a file in the browser's downloads. */
function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([prettyJson(data)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * The draft as campaign JSON, in an editor that works on a phone too: edit it
 * in place, paste or open JSON written elsewhere, or start from the template,
 * then apply it to the draft. Applying is a normal change, so it saves like
 * any edit and the checks run on it. Download the draft or the template.
 */
/**
 * The engine's checks on the editor's text, run in a worker a moment after
 * typing stops. null while the text isn't checked yet (or isn't JSON).
 */
function useLiveCheck(text: string | null, today: string): { text: string; problems: string[] } | null {
  const worker = useRef<Worker | null>(null)
  const seq = useRef(0)
  const [result, setResult] = useState<{ text: string; problems: string[] } | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  useEffect(() => {
    if (text === null) return
    const n = ++seq.current
    const t = setTimeout(() => {
      const r = packFromJson(text, today)
      if ('error' in r) return setResult({ text, problems: jsonStatus(text).ok ? [`(root): ${r.error}`] : [] })
      if (!worker.current) {
        worker.current = new Worker(new URL('./packCheck.worker.ts', import.meta.url), { type: 'module' })
      }
      const w = worker.current
      w.onmessage = (e: MessageEvent<PackCheckResult>) => {
        if (e.data.seq === seq.current) setResult({ text, problems: e.data.problems })
      }
      w.postMessage({ seq: n, pack: toSaved(r.pack) } satisfies PackCheckRequest)
    }, 500)
    return () => clearTimeout(t)
  }, [text, today])
  return result
}

export function JsonSection({ pack, onChange, today, readOnly, problems }: { pack: DraftPack; onChange: (p: DraftPack) => void; today: string; readOnly: boolean; problems: string[] }) {
  const saved = useMemo(() => prettyJson(toSaved(pack)), [pack])
  // null: the editor follows the draft. A string: edits not applied yet.
  const [edits, setEdits] = useState<string | null>(null)
  const [sure, setSure] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)
  const text = edits ?? saved
  const edited = edits !== null && edits !== saved
  // Unapplied edits are checked here as you type; the draft itself, by the server (which also checks pictures).
  const live = useLiveCheck(edited ? text : null, today)
  const checking = edited && live?.text !== text
  const liveProblems = live?.text === text ? live.problems : null
  const shown = useMemo(() => (edited ? (liveProblems ?? []) : problems), [edited, liveProblems, problems])
  const placed = useMemo(
    () =>
      shown.map((p) => {
        const at = locate(text, problemPath(p))
        return { problem: p, at, line: at ? text.slice(0, at.from).split('\n').length : null }
      }),
    [shown, text],
  )
  const marks = useMemo<EditorMark[]>(() => placed.flatMap((x) => (x.at ? [{ ...x.at, message: friendly(x.problem) }] : [])), [placed])
  const [jump, setJump] = useState<{ at: number } | null>(null)

  const replace = (json: string) => {
    const r = packFromJson(json, today)
    if ('error' in r) return setMessage({ error: true, text: r.error })
    onChange(r.pack)
    setEdits(null)
    setSure(false)
    setMessage({ error: false, text: `Applied: "${r.pack.title}" (${r.pack.pages.length} day${r.pack.pages.length === 1 ? '' : 's'}). Anything to fix is listed under the editor.` })
  }

  return (
    <div className="st-section">
      <h2>Campaign JSON</h2>
      <p>
        A campaign is one JSON file: the same thing this studio edits and the game loads. The template has one day of each kind (story with a roll, fight, shop, map, explore,
        a weekend rest day, and an ending), a hero, a foe and an item, all with placeholder text to write over.
      </p>
      <div className="st-day-tools">
        <button type="button" onClick={() => download('campaign-template.json', template)}>Download the template</button>
        <button type="button" onClick={() => download(`${slug(pack.title)}.json`, toSaved(pack))}>Download this campaign</button>
      </div>

      <h3>Editor</h3>
      <p className="st-hint">
        {readOnly
          ? 'This draft as JSON, to read, search and copy. Changes here are not saved.'
          : 'This draft as JSON. Edit it here, or paste over it, then apply it. Nothing changes in the draft until you do.'}
      </p>
      <Suspense
        fallback={
          <label className="st-field">
            {EDITOR_LABEL}
            <textarea rows={16} value={text} readOnly={readOnly} spellCheck={false} onChange={(e) => setEdits(e.target.value)} />
          </label>
        }
      >
        <JsonEditor value={text} onChange={setEdits} readOnly={readOnly} label={EDITOR_LABEL} marks={marks} jump={jump} />
      </Suspense>

      <div className="st-json-problems" aria-live="polite">
        {!jsonStatus(text).ok ? null : checking ? (
          <p className="st-hint">Checking…</p>
        ) : placed.length ? (
          <>
            <p>
              <strong>
                {placed.length} thing{placed.length === 1 ? '' : 's'} to fix
              </strong>{' '}
              {edited ? 'in the editor (not applied yet)' : 'in this draft'}. Tap one to go to it; they're also marked in the editor.
            </p>
            <ul className="st-problems">
              {placed.map((x, i) => (
                <li key={`${i}:${x.problem}`}>
                  {x.at ? (
                    <button type="button" className="st-link" onClick={() => setJump({ at: x.at!.from })}>
                      {x.line !== null && <span className="st-hint">Line {x.line}: </span>}
                      {friendly(x.problem)}
                    </button>
                  ) : (
                    friendly(x.problem)
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="st-hint">{edited ? 'No problems found in the editor.' : 'No problems found.'} The game can load this campaign.</p>
        )}
      </div>

      {!readOnly && (
        <>
          <div className="st-day-tools">
            <label className="st-file">
              Open a JSON file{' '}
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void f.text().then(setEdits)
                }}
              />
            </label>
            <button type="button" disabled={!edited} onClick={() => setEdits(null)}>Undo all edits (back to the draft)</button>
          </div>
          <h3>Apply to the draft</h3>
          <p className="st-hint">Everything in this draft is replaced by the editor's JSON, including its pictures and achievements. Download it first to keep a copy.</p>
          <label className="st-check">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> Yes, replace everything in this draft
          </label>
          <div className="st-day-tools">
            <button type="button" className="st-danger" disabled={!sure || !edited} onClick={() => replace(text)}>Replace with this JSON</button>
            <button type="button" disabled={!sure} onClick={() => replace(JSON.stringify(templateFor(pack.title)))}>Start over from the template</button>
          </div>
        </>
      )}
      {message && (
        <p role={message.error ? 'alert' : 'status'} className={message.error ? 'st-error' : 'st-hint'}>
          {message.text}
        </p>
      )}
    </div>
  )
}
