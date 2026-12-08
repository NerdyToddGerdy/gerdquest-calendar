// A hero's card: portrait, name, title, blurb and stat chips. Shared by the
// hero picker (NewCampaign), the preview (HeroPreview) and the confirm step
// (ConfirmHero), so a hero reads the same on each; each screen keeps its own
// class names and adds its extras as children.
import type { ReactNode } from 'react'
import { TRAITS, type HeroDef } from '@questender/engine/types'
import { formatSigned } from './format'
import { Portrait } from './Portrait'

interface Props {
  hero: HeroDef
  /** The wrapper element: `article` for the preview, `div` elsewhere. */
  as?: 'article' | 'div'
  /** The wrapper's class (e.g. hero-preview, hero-pick, confirm-hero). */
  className: string
  /** The portrait's class (e.g. preview-portrait, pick-portrait). */
  portraitClass: string
  ariaLabel?: string
  /** Show the blurb paragraph (default true). */
  blurb?: boolean
  /** Extra stat chips after HP / Atk / Def / Damage (e.g. weapon and starting coin). */
  extraStats?: ReactNode
  /** Show a row of trait chips (default true). */
  traits?: boolean
  children?: ReactNode
}

export function HeroCard({ hero: h, as: Tag = 'div', className, portraitClass, ariaLabel, blurb = true, extraStats, traits = true, children }: Props) {
  return (
    <Tag className={className} style={{ ['--hero' as string]: h.color }} aria-label={ariaLabel}>
      <Portrait id={h.id} name={h.name} className={portraitClass} />
      <h3>{h.name}</h3>
      <div className="muted">{h.title}</div>
      {blurb && <p>{h.blurb}</p>}
      <div className="mini-stats">
        <span>HP {h.maxHp}</span>
        <span>Atk {formatSigned(h.atk)}</span>
        <span>Def {formatSigned(h.def)}</span>
        <span>Damage d{h.dmgDie}</span>
        {extraStats}
      </div>
      {traits && (
        <div className="mini-stats">
          {TRAITS.map((t) => (
            <span key={t}>
              {t.toUpperCase()} {formatSigned(h.traits[t])}
            </span>
          ))}
        </div>
      )}
      {children}
    </Tag>
  )
}
