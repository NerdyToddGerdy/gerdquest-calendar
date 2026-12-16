import type { CSSProperties } from 'react'
import { styleLook } from '@questender/engine/rewards'
import type { Progress } from '@questender/engine/progress'

/** Near-white numbers on a dark #rrggbb tint, near-black on a light one (or any other colour). */
function contrastOn(tint: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(tint)
  if (!m) return '#1f1a12'
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5 ? '#fbf6ea' : '#1f1a12'
}

/** CSS variables for a look that has a `tint` instead of hand-written CSS (a campaign that arrived as data). */
function tintVars(category: string, tint: string): Record<string, string> {
  switch (category) {
    case 'paper':
      return { '--paper': `color-mix(in srgb, ${tint} 10%, var(--panel))` }
    case 'edge':
      return { '--edge': tint }
    case 'dice':
      // The 3D die is the tint itself, with numbers that stand out on it.
      return { '--die-fill': `color-mix(in srgb, ${tint} 24%, var(--panel))`, '--die-stroke': tint, '--die3d-body': tint, '--die3d-numbers': contrastOn(tint) }
    default:
      return {}
  }
}

/**
 * data-paper / data-dice / data-edge for the looks the player chose for the
 * whole desk (Customize; CSS in App.css reads them), plus inline CSS variables
 * for looks that only give a tint. A category left on "each campaign's own"
 * adds nothing, so every campaign shows its standard look there.
 */
export function styleAttrs(choice: Progress['lookChoice']): Record<string, string> & { style?: CSSProperties } {
  const out: Record<string, string> & { style?: CSSProperties } = {}
  let vars: Record<string, string> | undefined
  for (const [category, id] of Object.entries(choice ?? {})) {
    if (!id) continue
    out[`data-${category}`] = id
    const tint = styleLook(id)?.tint
    if (tint) vars = { ...vars, ...tintVars(category, tint) }
  }
  if (vars) out.style = vars as CSSProperties
  return out
}
