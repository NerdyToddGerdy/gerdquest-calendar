import type { DayImage } from '@questender/engine/types'
import { imageUrl } from '../ui/imageUrl'
import { Text } from './fields'
import { PORTRAIT_SIDE } from './images'
import type { StudioClient } from './studioClient'
import { useLatest } from './useLatest'
import { useUpload } from './useUpload'

/**
 * A hero's, foe's or friend's picture: uploaded like a page picture, but smaller. The
 * game shows it on cards and in fight scenes in place of the drawn figure.
 */
export function PortraitImage({ image, name, onChange, client, friend = false }: { image?: DayImage; name: string; friend?: boolean; onChange: (i: DayImage | undefined) => void; client: StudioClient | null }) {
  const { busy, error, upload, preview } = useUpload(client, PORTRAIT_SIDE)
  const latest = useLatest({ image, name, onChange })
  const src = image ? (preview(image.key) ?? imageUrl(image.key)) : null

  async function pick(file: File | undefined) {
    const key = await upload(file)
    // The name is a fair first description; the creator can say more.
    const now = latest.current
    if (key && now) now.onChange({ key, alt: now.image?.alt || now.name })
  }

  return (
    <fieldset className="st-image st-portrait-box">
      <legend>Picture</legend>
      <div className="st-portrait-body">
        <div className="st-preview st-portrait">
          {image && src ? <img src={src} alt={image.alt} /> : <span className="st-hint">{image ? `Uploaded (${image.key}); the preview shows once the image host is set up.` : friend ? 'No picture yet: a friend needs one.' : 'No picture: the game draws a figure.'}</span>}
        </div>
        <div>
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
              <Text label="Describe the picture" value={image.alt} onChange={(alt) => onChange({ ...image, alt })} hint="Read aloud to players who use a screen reader. Required." />
              <button type="button" className="st-small st-danger" onClick={() => onChange(undefined)}>
                Take the picture off
              </button>
            </>
          )}
        </div>
      </div>
      <p className="st-hint">
        {friend ? 'Shown in the scene of each day you put them on.' : 'Shown on cards and in fight scenes instead of a drawn figure.'} Works best as a cut-out (transparent background) of them standing and facing right, about 6:7. It's shrunk to WebP ({PORTRAIT_SIDE} pixels at most) and anyone with its link can see it once it's uploaded, so only upload pictures you made and are happy to share.
      </p>
    </fieldset>
  )
}
