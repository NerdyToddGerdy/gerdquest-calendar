import { useEffect, useRef, type CSSProperties } from 'react'
import { playSealSound } from '../../sound/seal'
import { sealSvg, STAMP_SVG, type SealKind } from './sealArt'
import './rank-seals.css'

/** When the stamp lands, in seconds after the press starts (matches .seal-press in rank-seals.css). */
const IMPACT = 0.66
/** How long it rests on the wax before lifting. */
const LIFT = 0.43

interface Props {
  kind: SealKind
  /** CSS colour of a campaign seal. */
  color?: string
  design?: string
  /** A letter pressed into a full-size campaign seal. */
  mark?: string
  size?: number
  simple?: boolean
  /** Made just now: a stamp presses it in, with a sound. Never applies to a late seal. */
  press?: boolean
  /** Seconds to wait before pressing (a gold seal follows the campaign's). */
  delay?: number
  label?: string
  className?: string
}

/**
 * A wax seal. Pressed: a brass stamp drops in, the wax spreads out from under
 * it, the stamp lifts away and a glint crosses the fresh wax, with a knock, a
 * squelch and a peel. With reduced motion the seal simply appears. The bland
 * late seal never animates or makes a sound.
 */
export function Seal({ kind, color, design, mark, size = 48, simple, press, delay = 0, label, className = '' }: Props) {
  const animate = !!press && kind !== 'late'
  const played = useRef(false)
  useEffect(() => {
    if (animate && !played.current) {
      played.current = true
      const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
      playSealSound(still ? delay : delay + IMPACT, LIFT)
    }
  }, [animate, delay])
  const style = { width: size, height: size, ['--seal-delay' as string]: `${delay}s` } as CSSProperties
  return (
    <span
      className={`seal seal-${kind} ${animate ? 'seal-press' : ''} ${className}`}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-design={kind === 'gold' ? (design ?? 'classic') : undefined}
    >
      <span className="seal-wax" dangerouslySetInnerHTML={{ __html: sealSvg({ kind, color, design, size, simple, mark }) }} />
      {animate && <span className="seal-stamp" aria-hidden="true" dangerouslySetInnerHTML={{ __html: STAMP_SVG }} />}
    </span>
  )
}
