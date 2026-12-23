import { PortraitArt } from './portraits/draw'
import { portraitSpec } from './portraits/foes'
import { BOX } from './portraits/spec'
import { usePicture } from './portraits/usePicture'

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

/** The square (in scene units) a ridden friend's picture is centred in, and how tall the rider is. */
const RIDE = { x: 14, y: 14, side: 184, rider: 96 } as const

/**
 * The hero riding a friend through the air (inside the scene's 400x200 SVG).
 * Hero pictures stand, so the legs fade out just below the seat, as if sunk in
 * the friend's fur.
 */
export function SceneRider({ src, onError, hero, seat }: { src: string; onError?: () => void; hero?: string; seat: { x: number; y: number } }) {
  const x = RIDE.x + (RIDE.side * seat.x) / 100
  // A seat near the top of the picture would put the rider's head out of the scene: the pair fly lower instead.
  const headroom = RIDE.rider * 0.64 + 4
  const top = Math.max(RIDE.y, headroom - (RIDE.side * seat.y) / 100)
  const y = top + (RIDE.side * seat.y) / 100
  return (
    <g className="scene-ride">
      <image href={src} x={RIDE.x} y={top} width={RIDE.side} height={RIDE.side} preserveAspectRatio="xMidYMid meet" onError={onError} />
      {hero && (
        <>
          <linearGradient id="scene-seat" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y - 2} y2={y + 8}>
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="scene-rider" maskUnits="userSpaceOnUse" x="0" y="-100" width="400" height="300">
            <rect x="0" y="-100" width="400" height="300" fill="url(#scene-seat)" />
          </mask>
          <g mask="url(#scene-rider)">
            <SceneActor id={hero} x={x} y={y + RIDE.rider * 0.36} height={RIDE.rider} />
          </g>
        </>
      )}
    </g>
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
