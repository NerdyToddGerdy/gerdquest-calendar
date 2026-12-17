import { useEffect, useRef } from 'react'
import { playSealSound } from '../../sound/seal'
import { sealSvg, type SealKind } from './sealArt'
import './rank-seals.css'

interface Props {
  kind: SealKind
  /** CSS colour of a campaign seal. */
  color?: string
  design?: string
  size?: number
  simple?: boolean
  /** Made just now: press in with the stamp animation and sound. Never applies to a late seal. */
  press?: boolean
  label?: string
  className?: string
}

/** A wax seal. The bland late seal never animates or makes a sound. */
export function Seal({ kind, color, design, size = 48, simple, press, label, className = '' }: Props) {
  const animate = !!press && kind !== 'late'
  const played = useRef(false)
  useEffect(() => {
    if (animate && !played.current) {
      played.current = true
      playSealSound()
    }
  }, [animate])
  return (
    <span
      className={`seal seal-${kind} ${animate ? 'seal-press' : ''} ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-design={kind === 'gold' ? (design ?? 'classic') : undefined}
      dangerouslySetInnerHTML={{ __html: sealSvg({ kind, color, design, size, simple }) }}
    />
  )
}
