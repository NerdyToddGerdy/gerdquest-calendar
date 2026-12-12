import { useState } from 'react'
import { PORTRAIT_IMAGES } from './portraits/art'
import { PortraitArt } from './portraits/draw'
import { portraitSpec } from './portraits/foes'
import { BOX } from './portraits/spec'
import { uploadedPortrait } from './portraits/uploaded'

/** The picture to show for a character: an uploaded one (until it fails to load), else imported art. */
function usePicture(id: string): { src: string | undefined; alt: string | undefined; onError: (() => void) | undefined } {
  const [failed, setFailed] = useState<string | null>(null)
  const up = uploadedPortrait(id)
  if (up && failed !== up.src) return { src: up.src, alt: up.alt, onError: () => setFailed(up.src) }
  return { src: PORTRAIT_IMAGES[id], alt: undefined, onError: undefined }
}

interface Props {
  /** Hero or enemy id. */
  id: string
  /** Accessible name. */
  name: string
  className?: string
  /** Hidden from screen readers when the text beside it already names the character. */
  decorative?: boolean
}

/** A framed character portrait: the creator's uploaded picture or imported art if present, otherwise drawn. */
export function Portrait({ id, name, className = '', decorative = false }: Props) {
  const { src: img, alt, onError } = usePicture(id)
  const spec = portraitSpec(id)
  if (!img && !spec) return null
  return (
    <div className={`portrait ${className}`} aria-hidden={decorative || undefined}>
      {img ? (
        <img src={img} alt={decorative ? '' : alt || name} onError={onError} />
      ) : (
        <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} role="img" aria-label={name}>
          <PortraitArt spec={spec!} />
        </svg>
      )}
    </div>
  )
}

/**
 * A character standing in a scene (inside the scene's 400x200 SVG). `x` is the
 * center of their feet, `y` the ground line, `height` their drawn height.
 * `flip` turns them to face left (bosses face the hero).
 */
export function SceneActor({ id, x, y, height, flip = false }: { id: string; x: number; y: number; height: number; flip?: boolean }) {
  const { src: img, onError } = usePicture(id)
  const spec = portraitSpec(id)
  if (!img && !spec) return null
  const s = height / BOX.h
  const w = BOX.w * s
  const mirror = flip ? `translate(${x * 2} 0) scale(-1 1)` : ''
  return (
    <g className="scene-actor" transform={mirror}>
      {img ? (
        <image href={img} x={x - w / 2} y={y - height} width={w} height={height} preserveAspectRatio="xMidYMax meet" onError={onError} />
      ) : (
        <g transform={`translate(${x - w / 2} ${y - height}) scale(${s})`}>
          <PortraitArt spec={spec!} />
        </g>
      )}
    </g>
  )
}
