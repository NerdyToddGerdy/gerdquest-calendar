import { lazy, Suspense, useId, useRef, useState } from 'react'
import type { Day, HiddenIcon, MapSpot, PageImage, PictureFrame, Weather } from '@questender/engine/types'
import { focusPosition, frameRatio, imageUrl } from '../ui/imageUrl'
import { bestFrame, focusAt, framingAxes, nudge, visibleBox, type Focus } from './dayLayout'
import { Text } from './fields'
import { shapeOf } from './images'
import type { StudioClient } from './studioClient'
import { useLatest } from './useLatest'
import { useUpload } from './useUpload'
import { markOf, placeables, withSpot } from './mapSpots'
import { useSceneMotion } from '../ui/sceneMotion'

const SceneWeather = lazy(() => import('../ui/SceneWeather'))

/**
 * A page's picture: pick a file, it is shrunk to WebP and uploaded, and the
 * page names it by hash. Clicking the picture places a hidden find there (on
 * an explore page) or a step's option as a map choice.
 */
export function DayImage({ day, onChange, client, explore, className, children }: { day: Day; onChange: (d: Day) => void; client: StudioClient | null; explore: boolean; className?: string; children?: React.ReactNode }) {
  const { busy, error, upload, preview } = useUpload(client)
  const latest = useLatest({ day, onChange })
  const targets = placeables(day, explore)
  const [targetKey, setTargetKey] = useState(targets[0]?.key ?? '')
  const target = targets.find((t) => t.key === targetKey) ?? targets[0]
  const image = day.image
  const src = image ? (preview(image.key) ?? imageUrl(image.key)) : null
  // The picture's width / height, once its preview has loaded (for the framing controls).
  const [ratio, setRatio] = useState<{ key: string; value: number } | null>(null)
  const loaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.naturalHeight && image) setRatio({ key: image.key, value: img.naturalWidth / img.naturalHeight })
  }
  const setFocus = (focus: Focus | undefined) => image && onChange({ ...day, image: { ...image, focus } })
  const setFrame = (frame: PictureFrame | undefined) => image && onChange({ ...day, image: { ...image, frame } })

  async function pick(file: File | undefined) {
    const [key, shape] = await Promise.all([upload(file), file ? shapeOf(file) : null])
    // A new picture starts centred, in the frame closest to its shape: the old framing was for the old one.
    const now = latest.current
    if (key && now) now.onChange({ ...now.day, image: { key, alt: now.day.image?.alt ?? '', ...(shape ? { frame: bestFrame(shape) } : {}) } })
  }
  // The preview takes the game's scene box shape (at most 400px tall, like the game's).
  const box = frameRatio(image?.frame)
  const boxStyle = { aspectRatio: String(box), maxWidth: `${Math.round(Math.min(640, 400 * box))}px` }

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
    <fieldset className={`st-image${className ? ` ${className}` : ''}`}>
      <legend>Picture</legend>
      {client ? (
        <label className="st-upload">
          {image ? 'Replace the picture' : 'Upload a picture'}
          <input type="file" accept="image/*" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      ) : (
        <p className="st-hint">Uploading needs the studio server.</p>
      )}
      {busy && <output>Uploading… Stay on this page until it’s done. You can keep editing.</output>}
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
              <button type="button" className="st-preview st-placing" style={boxStyle} onClick={place} aria-label={`Place ${target.label} on the picture (click where it goes)`}>
                <Preview src={src} image={image} icons={explore ? (day.icons ?? []) : []} spots={spots} weather={day.weather} onLoad={loaded} />
              </button>
            </>
          ) : (
            <div className="st-preview" style={boxStyle}>
              <Preview src={src} image={image} icons={[]} spots={[]} weather={day.weather} onLoad={loaded} />
            </div>
          )}
          {src && <Framing src={src} image={image} ratio={ratio?.key === image.key ? ratio.value : null} onChange={setFocus} onFrame={setFrame} />}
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
      {children}
      <p className="st-hint">Your picture is shrunk to WebP (1600 pixels wide at most) and stored on the game's image host. Anyone with its link can see it once it's uploaded, so only upload pictures you made and are happy to share.</p>
    </fieldset>
  )
}

const FRAMES: { frame: PictureFrame | undefined; label: string }[] = [
  { frame: 'wide', label: 'Wide (16:9)' },
  { frame: 'square', label: 'Square' },
  { frame: 'tall', label: 'Tall (3:4)' },
  { frame: undefined, label: 'Banner (2:1)' },
]
const frameLabel = (frame: PictureFrame | undefined) => FRAMES.find((f) => f.frame === frame)!.label

/**
 * Framing: the game shows a page picture cropped to its frame, a scene box of
 * the shape chosen here (the preview above shows exactly that crop). An upload
 * starts in the frame closest to the picture's shape. Move the crop to keep
 * what matters in view: nudge it, drag the sliders, or click the whole
 * picture where the view should be. Hidden finds and map spots sit on the
 * crop, so frame first.
 */
export function Framing({ src, image, ratio, onChange, onFrame }: { src: string; image: PageImage; ratio: number | null; onChange: (f: Focus | undefined) => void; onFrame: (f: PictureFrame | undefined) => void }) {
  // Two pictures on a day can be the same file, so the radio group isn't named after it.
  const group = useId()
  if (ratio === null) return null
  const frame = frameRatio(image.frame)
  const best = bestFrame(ratio)
  const axes = framingAxes(ratio, frame)
  const focus = image.focus ?? { x: 50, y: 50 }
  const box = visibleBox(ratio, focus, frame)
  const pick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (e.detail === 0) return // keyboard: the buttons and sliders do this
    onChange(focusAt(ratio, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, focus, frame))
  }
  return (
    <fieldset className="st-framing">
      <legend>Framing</legend>
      <fieldset className="st-frame-shapes">
        <legend>Shape of the game's view</legend>
        {FRAMES.map((f) => (
          <label key={f.label} className="st-check">
            <input type="radio" name={group} checked={image.frame === f.frame} onChange={() => onFrame(f.frame)} />
            {f.label}
            {f.frame === best && <span className="st-badge">fits best</span>}
          </label>
        ))}
      </fieldset>
      {!axes.x && !axes.y ? (
        <p className="st-hint">This picture has the same shape as the {frameLabel(image.frame)} view, so the game shows all of it: nothing to move.</p>
      ) : (
        <>
          <p className="st-hint">
            The game shows the part in the view above ({frameLabel(image.frame)}). This picture is {axes.x ? 'wider' : 'taller'} than that, so some of it is cut off: move it until the part that
            matters is in view. Place hidden finds and map spots after framing, as they sit on what's shown.
          </p>
          <div className="st-framing-body">
            <button type="button" className="st-framing-whole" style={{ aspectRatio: String(ratio), width: `${Math.round(Math.min(320, 280 * ratio))}px` }} onClick={pick} aria-label="The whole picture: click where the game's view should be">
              <img src={src} alt="" />
              <span className="st-framing-box" style={{ left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} aria-hidden="true" />
            </button>
            <div className="st-framing-controls">
              {axes.x && (
                <>
                  <div className="st-row">
                    <button type="button" className="st-small" disabled={focus.x <= 0} onClick={() => onChange(nudge(focus, -10, 0))}>◀ Show more of the left</button>
                    <button type="button" className="st-small" disabled={focus.x >= 100} onClick={() => onChange(nudge(focus, 10, 0))}>Show more of the right ▶</button>
                  </div>
                  <label className="st-field">
                    Left to right ({focus.x}%)
                    <input type="range" min={0} max={100} value={focus.x} onChange={(e) => onChange({ ...focus, x: Number(e.target.value) })} />
                  </label>
                </>
              )}
              {axes.y && (
                <>
                  <div className="st-row">
                    <button type="button" className="st-small" disabled={focus.y <= 0} onClick={() => onChange(nudge(focus, 0, -10))}>▲ Show more of the top</button>
                    <button type="button" className="st-small" disabled={focus.y >= 100} onClick={() => onChange(nudge(focus, 0, 10))}>Show more of the bottom ▼</button>
                  </div>
                  <label className="st-field">
                    Top to bottom ({focus.y}%)
                    <input type="range" min={0} max={100} value={focus.y} onChange={(e) => onChange({ ...focus, y: Number(e.target.value) })} />
                  </label>
                </>
              )}
              <button type="button" className="st-small" disabled={!image.focus} onClick={() => onChange(undefined)}>Centre it again</button>
            </div>
          </div>
        </>
      )}
    </fieldset>
  )
}

export function Preview({ src, image, icons, spots, weather, onLoad }: { weather?: Weather; src: string | null; image: PageImage; icons: HiddenIcon[]; spots: (MapSpot & { mark: string })[]; onLoad: (e: React.SyntheticEvent<HTMLImageElement>) => void }) {
  const over = useRef<HTMLSpanElement>(null)
  const moving = useSceneMotion(over, !!weather)
  return (
    <>
      {src ? <img src={src} alt={image.alt} style={{ objectPosition: focusPosition(image.focus) }} onLoad={onLoad} /> : <span className="st-hint">Uploaded ({image.key}); the preview shows once the image host is set up.</span>}
      <span ref={over} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{weather && moving && <Suspense fallback={null}><SceneWeather weather={weather} /></Suspense>}</span>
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
