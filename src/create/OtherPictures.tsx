import { useState } from 'react'
import type { Day, PageImageIf } from '@questender/engine/types'
import { frameRatio, imageUrl } from '../ui/imageUrl'
import { Framing, Preview } from './DayImage'
import { bestFrame } from './dayLayout'
import { Check, Pick, Text } from './fields'
import { shapeOf } from './images'
import { describeUnlock, unlockChoices, type DraftPack } from './model'
import type { StudioClient } from './studioClient'
import { useLatest } from './useLatest'
import { useUpload } from './useUpload'

/**
 * A page's other pictures (`imageIf`): each replaces the page's own picture
 * for players whose story went a certain way. The first that fits is shown.
 */
export default function OtherPictures({ day, pack, onChange, client }: { day: Day; pack: DraftPack; onChange: (d: Day) => void; client: StudioClient | null }) {
  const { busy, error, upload, preview } = useUpload(client)
  const list = day.imageIf ?? []
  const latest = useLatest({ day, onChange })
  const { flags, marks, pages } = unlockChoices(pack)
  // A lost fight counts too (`lost:<page>`), beside the list's won ones.
  const lost = pack.pages.flatMap((p) => (p.combat || p.dogfight ? [[`lost:${p.id}`, `Lose the fight on "${p.title}"`] as const] : []))
  const whens = [...flags.map((id) => [id, describeUnlock({ kind: 'flag', id }, pages)] as const), ...lost, ...marks.map((id) => [id, describeUnlock({ kind: 'legacy', id }, pages)] as const)]
  const put = (next: PageImageIf[]) => onChange({ ...day, imageIf: next.length ? next : undefined })

  async function add(file: File | undefined) {
    const [key, shape] = await Promise.all([upload(file), file ? shapeOf(file) : null])
    // It starts in the page's own frame, so map pins and hidden finds stay where they were put.
    const now = latest.current
    const frame = now?.day.image ? now.day.image.frame : shape ? bestFrame(shape) : undefined
    if (key && now) now.onChange({ ...now.day, imageIf: [...(now.day.imageIf ?? []), { if: whens[0]?.[0] ?? '', key, alt: '', ...(frame ? { frame } : {}) }] })
  }

  return (
    <fieldset className="st-other-pictures">
      <legend>Other pictures</legend>
      <p className="st-hint">Shown in place of the picture above when the story went a certain way, like a different ending. If more than one fits, the first is shown.</p>
      {list.map((image, i) => (
        <OtherPicture
          key={i}
          n={i + 1}
          image={image}
          day={day}
          src={preview(image.key) ?? imageUrl(image.key)}
          whens={whens}
          onChange={(next) => put(list.map((x, j) => (j === i ? next : x)))}
          onRemove={() => put(list.filter((_, j) => j !== i))}
        />
      ))}
      {!whens.length && <p className="st-hint">You can add one once a day has a fight, or a choice that sets a story flag.</p>}
      {client && whens.length > 0 && (
        <label className="st-upload">
          Add another picture
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              const input = e.target
              void add(input.files?.[0]).then(() => { input.value = '' })
            }}
          />
        </label>
      )}
      {busy && <output>Uploading… Stay on this page until it’s done. You can keep editing.</output>}
      {error && <p role="alert" className="st-error">{error}</p>}
    </fieldset>
  )
}

function OtherPicture({ n, image, day, src, whens, onChange, onRemove }: { n: number; image: PageImageIf; day: Day; src: string | null; whens: (readonly [string, string])[]; onChange: (i: PageImageIf) => void; onRemove: () => void }) {
  const [ratio, setRatio] = useState<number | null>(null)
  const box = frameRatio(image.frame)
  const not = image.if.startsWith('!')
  const id = not ? image.if.slice(1) : image.if
  // Keep what the draft says even if no day sets it any more: the check names it.
  const options = whens.some(([w]) => w === id) ? whens : [[id, id ? `"${id}" (no day sets this)` : 'Pick one'] as const, ...whens]
  const spots = day.steps.flatMap((st) => st.options.flatMap((o) => (o.at ? [{ ...o.at, mark: '•' }] : [])))
  return (
    <fieldset className="st-other-picture">
      <legend>Other picture {n}</legend>
      <div className="st-preview" style={{ aspectRatio: String(box), maxWidth: `${Math.round(Math.min(640, 400 * box))}px` }}>
        <Preview
          src={src}
          image={image}
          icons={day.icons ?? []}
          spots={spots}
          weather={day.weather}
          onLoad={(e) => e.currentTarget.naturalHeight && setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
        />
      </div>
      <Pick label="Show it when" value={id} options={options} onChange={(w) => onChange({ ...image, if: `${not ? '!' : ''}${w}` })} />
      <Check label="Only when that didn't happen" checked={not} onChange={(on) => onChange({ ...image, if: `${on ? '!' : ''}${id}` })} />
      <Text label="Describe this picture" value={image.alt} onChange={(alt) => onChange({ ...image, alt })} hint="Read aloud to players who use a screen reader. Required." />
      {src && <Framing src={src} image={image} ratio={ratio} onChange={(focus) => onChange({ ...image, focus })} onFrame={(frame) => onChange({ ...image, frame })} />}
      <button type="button" className="st-small st-danger" onClick={onRemove}>
        Remove this picture
      </button>
    </fieldset>
  )
}
