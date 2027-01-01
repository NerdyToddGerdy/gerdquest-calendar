import type { DayImage } from '@questender/engine/types'
import { imageUrl } from '../ui/imageUrl'
import { Text } from './fields'
import type { StudioClient } from './studioClient'
import { useLatest } from './useLatest'
import { useUpload } from './useUpload'

/**
 * The campaign's Bookshop cover. Its own upload wins; without one the Bookshop
 * shows the first day's picture, and with neither it draws the campaign's
 * scene. Publishing moves the cover into the Bookshop listing (it never goes
 * into the pack players get).
 */
export function CoverImage({ cover, firstDay, title, onChange, client }: { cover?: DayImage; firstDay?: DayImage; title: string; onChange: (c: DayImage | undefined) => void; client: StudioClient | null }) {
  const { busy, error, upload, preview } = useUpload(client)
  const latest = useLatest({ cover, title, onChange })
  const shown = cover ?? firstDay
  const src = shown ? (preview(shown.key) ?? imageUrl(shown.key)) : null

  async function pick(file: File | undefined) {
    const key = await upload(file)
    // The title is a fair first description; the creator can say more.
    const now = latest.current
    if (key && now) now.onChange({ key, alt: now.cover?.alt || `The cover of ${now.title || 'this campaign'}` })
  }

  return (
    <fieldset className="st-image st-cover-box">
      <legend>Bookshop cover</legend>
      {src ? (
        // The two crops the Bookshop makes: the book on the shelf, and the counter beside it.
        <div className="st-cover-crops">
          <figure>
            <div className="st-preview st-cover-shelf">
              <img src={src} alt={shown!.alt} />
            </div>
            <figcaption className="st-hint">On the shelf</figcaption>
          </figure>
          <figure>
            <div className="st-preview st-cover-counter">
              <img src={src} alt="" />
            </div>
            <figcaption className="st-hint">On the counter</figcaption>
          </figure>
        </div>
      ) : (
        <p className="st-hint">{shown ? 'The preview shows once the image host is set up.' : 'No picture yet: the Bookshop draws a scene.'}</p>
      )}
      <p className="st-hint">
        {cover ? 'Your cover.' : firstDay ? "No cover of its own: the Bookshop shows the first day's picture." : "No cover and no day pictures: the Bookshop draws a scene. Upload one, or add a picture to the first day."}
      </p>
      {client ? (
        <label className="st-upload">
          {cover ? 'Replace the cover' : 'Upload a cover'}
          <input type="file" accept="image/*" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      ) : (
        <p className="st-hint">Uploading needs the studio server.</p>
      )}
      {busy && <output>Uploading… Stay on this page until it’s done. You can keep editing.</output>}
      {error && <p role="alert" className="st-error">{error}</p>}
      {cover && (
        <>
          <Text label="Describe the cover" value={cover.alt} onChange={(alt) => onChange({ ...cover, alt })} hint="Read aloud to players who use a screen reader. Required." />
          <button type="button" className="st-small st-danger" onClick={() => onChange(undefined)}>
            {firstDay ? "Use the first day's picture instead" : 'Take the cover off'}
          </button>
        </>
      )}
      <p className="st-hint">Cropped to the book's shape on the shelf, so keep what matters near the middle. Anyone with its link can see it once it's uploaded, so only upload pictures you made and are happy to share.</p>
    </fieldset>
  )
}
