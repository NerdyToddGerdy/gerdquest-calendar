import { useState } from 'react'
import template from './campaign-template.json'
import { Area, Field } from './fields'
import { packFromJson, slug, templateFor, toSaved, type DraftPack } from './model'

/** Save text as a file in the browser's downloads. */
function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * The draft as campaign JSON: download it or the template, or replace the
 * draft with JSON written elsewhere (pasted or from a file). Replacing is a
 * normal change, so it saves like any edit and the checks run on it.
 */
export function JsonSection({ pack, onChange, today, readOnly }: { pack: DraftPack; onChange: (p: DraftPack) => void; today: string; readOnly: boolean }) {
  const [text, setText] = useState('')
  const [sure, setSure] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)

  const replace = (json: string) => {
    const r = packFromJson(json, today)
    if ('error' in r) return setMessage({ error: true, text: r.error })
    onChange(r.pack)
    setText('')
    setSure(false)
    setMessage({ error: false, text: `Replaced with "${r.pack.title}" (${r.pack.pages.length} day${r.pack.pages.length === 1 ? '' : 's'}). See "Check and send" for anything to fix.` })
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

      {!readOnly && (
        <>
          <h3>Replace this draft with JSON</h3>
          <p className="st-hint">Everything in this draft is replaced, including its pictures and achievements. Download it first to keep a copy.</p>
          <Area label="Paste JSON" value={text} onChange={setText} rows={8} />
          <Field label="Or pick a file">
            {(id) => (
              <input
                id={id}
                type="file"
                accept="application/json,.json"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void f.text().then(setText)
                }}
              />
            )}
          </Field>
          <label className="st-check">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> Yes, replace everything in this draft
          </label>
          <div className="st-day-tools">
            <button type="button" className="st-danger" disabled={!sure || !text.trim()} onClick={() => replace(text)}>Replace with this JSON</button>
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
