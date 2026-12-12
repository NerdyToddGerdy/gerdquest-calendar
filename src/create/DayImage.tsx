import { useState } from 'react'
import type { Day, HiddenIcon, MapSpot } from '@questender/engine/types'
import { imageUrl } from '../ui/imageUrl'
import { Text } from './fields'
import type { StudioClient } from './studioClient'
import { useUpload } from './useUpload'
import { markOf, placeables, withSpot } from './mapSpots'

/**
 * A page's picture: pick a file, it is shrunk to WebP and uploaded, and the
 * page names it by hash. Clicking the picture places a hidden find there (on
 * an explore page) or a step's option as a map choice.
 */
export function DayImage({ day, onChange, client, explore }: { day: Day; onChange: (d: Day) => void; client: StudioClient | null; explore: boolean }) {
  const { busy, error, upload, preview } = useUpload(client)
  const targets = placeables(day, explore)
  const [targetKey, setTargetKey] = useState(targets[0]?.key ?? '')
  const target = targets.find((t) => t.key === targetKey) ?? targets[0]
  const image = day.image
  const src = image ? (preview(image.key) ?? imageUrl(image.key)) : null

  async function pick(file: File | undefined) {
    const key = await upload(file)
    if (key) onChange({ ...day, image: { key, alt: image?.alt ?? '' } })
  }

  const place = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    // A keyboard press has no pointer position: the find goes in the middle.
    const pointer = e.detail > 0
    const x = pointer ? Math.round(((e.clientX - r.left) / r.width) * 100) : 50
    const y = pointer ? Math.round(((e.clientY - r.top) / r.height) * 100) : 50
    if (target?.step !== undefined && target.option !== undefined) return onChange(withSpot(day, target.step, target.option, { x, y }))
    const icon: HiddenIcon = { kind: 'loot', x, y }
    onChange({ ...day, icons: [...(day.icons ?? []), icon] })
  }
  const spots = day.steps.flatMap((st, i) => st.options.flatMap((o, j) => (o.at ? [{ ...o.at, mark: markOf(day, i, j) }] : [])))

  return (
    <fieldset className="st-image">
      <legend>Picture</legend>
      <p className="st-hint">Your picture is shrunk to WebP (1600 pixels wide at most) and stored on the game's image host. Anyone with its link can see it once it's uploaded, so only upload pictures you made and are happy to share.</p>
      {client ? (
        <label className="st-upload">
          {image ? 'Replace the picture' : 'Upload a picture'}
          <input type="file" accept="image/*" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      ) : (
        <p className="st-hint">Uploading needs the studio server.</p>
      )}
      {busy && <output>Uploading…</output>}
      {error && <p role="alert" className="st-error">{error}</p>}
      {image && (
        <>
          {target ? (
            <>
              <label className="st-field">
                Clicking the picture places{' '}
                <select value={target.key} onChange={(e) => setTargetKey(e.target.value)}>
                  {targets.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="st-preview st-placing" onClick={place} aria-label={`Place ${target.label} on the picture (click where it goes)`}>
                <Preview src={src} image={image} icons={explore ? (day.icons ?? []) : []} spots={spots} />
              </button>
            </>
          ) : (
            <div className="st-preview">
              <Preview src={src} image={image} icons={[]} spots={[]} />
            </div>
          )}
          <Text label="Describe the picture" value={image.alt} onChange={(alt) => onChange({ ...day, image: { ...image, alt } })} hint="Read aloud to players who use a screen reader. Required." />
          <button type="button" className="st-small st-danger" onClick={() => onChange({ ...day, image: undefined })}>
            Take the picture off this day
          </button>
        </>
      )}
      {explore && (
        <div className="st-icons">
          <p className="st-hint">{image ? 'Click the picture to hide a find there.' : 'Hidden finds go on the picture: upload one first, or add them at a set place:'}</p>
          {!image && (
            <button type="button" className="st-small" onClick={() => onChange({ ...day, icons: [...(day.icons ?? []), { kind: 'loot', x: 50, y: 60 }] })}>
              Add a hidden find in the middle
            </button>
          )}
          <ul>
            {(day.icons ?? []).map((ic, i) => (
              <li key={i}>
                Find {i + 1} at {ic.x}%, {ic.y}%:{' '}
                <select
                  aria-label={`Find ${i + 1} kind`}
                  value={ic.kind}
                  onChange={(e) => onChange({ ...day, icons: (day.icons ?? []).map((x, j) => (j === i ? { ...x, kind: e.target.value as HiddenIcon['kind'] } : x)) })}
                >
                  <option value="loot">Loot</option>
                  <option value="pickpocket">Unattended purse</option>
                </select>{' '}
                <button type="button" className="st-small" onClick={() => onChange({ ...day, icons: (day.icons ?? []).filter((_, j) => j !== i) })}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </fieldset>
  )
}

function Preview({ src, image, icons, spots }: { src: string | null; image: { key: string; alt: string }; icons: HiddenIcon[]; spots: (MapSpot & { mark: string })[] }) {
  return (
    <>
      {src ? <img src={src} alt={image.alt} /> : <span className="st-hint">Uploaded ({image.key}); the preview shows once the image host is set up.</span>}
      {icons.map((ic, i) => (
        <span key={i} className="st-pin" style={{ left: `${ic.x}%`, top: `${ic.y}%` }} aria-hidden="true">
          {ic.kind === 'pickpocket' ? '¤' : '✦'}
        </span>
      ))}
      {spots.map((sp, i) => (
        <span key={`spot-${i}`} className="st-pin st-spot" style={{ left: `${sp.x}%`, top: `${sp.y}%` }} aria-hidden="true">
          {sp.mark}
        </span>
      ))}
    </>
  )
}
