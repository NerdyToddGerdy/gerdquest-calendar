import { useState } from 'react'
import type { Day, HiddenIcon } from '@questender/engine/types'
import { imageUrl } from '../ui/imageUrl'
import { Text } from './fields'
import { sha256Hex, toBase64, toWebp } from './images'
import type { StudioClient } from './studioClient'

/**
 * A page's picture: pick a file, it is shrunk to WebP and uploaded, and the
 * page names it by hash. On an explore page, clicking the picture places a
 * hidden find there.
 */
export function DayImage({ day, onChange, client, explore }: { day: Day; onChange: (d: Day) => void; client: StudioClient | null; explore: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [local, setLocal] = useState<{ key: string; url: string } | null>(null)
  const image = day.image
  const src = image ? (local?.key === image.key ? local.url : imageUrl(image.key)) : null

  async function pick(file: File | undefined) {
    if (!file || !client) return
    setBusy(true)
    setError(null)
    try {
      const bytes = await toWebp(file)
      const hash = await sha256Hex(bytes)
      const { key } = await client.uploadImage(hash, toBase64(bytes))
      setLocal({ key, url: URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/webp' })) })
      onChange({ ...day, image: { key, alt: image?.alt ?? '' } })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const place = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    // A keyboard press has no pointer position: the find goes in the middle.
    const pointer = e.detail > 0
    const x = pointer ? Math.round(((e.clientX - r.left) / r.width) * 100) : 50
    const y = pointer ? Math.round(((e.clientY - r.top) / r.height) * 100) : 50
    const icon: HiddenIcon = { kind: 'loot', x, y }
    onChange({ ...day, icons: [...(day.icons ?? []), icon] })
  }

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
          {explore ? (
            <button type="button" className="st-preview st-placing" onClick={place} aria-label="Hide a find on the picture (click where it goes)">
              <Preview src={src} image={image} icons={day.icons ?? []} />
            </button>
          ) : (
            <div className="st-preview">
              <Preview src={src} image={image} icons={[]} />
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

function Preview({ src, image, icons }: { src: string | null; image: { key: string; alt: string }; icons: HiddenIcon[] }) {
  return (
    <>
      {src ? <img src={src} alt={image.alt} /> : <span className="st-hint">Uploaded ({image.key}); the preview shows once the image host is set up.</span>}
      {icons.map((ic, i) => (
        <span key={i} className="st-pin" style={{ left: `${ic.x}%`, top: `${ic.y}%` }} aria-hidden="true">
          {ic.kind === 'pickpocket' ? '¤' : '✦'}
        </span>
      ))}
    </>
  )
}
