import type { CSSProperties } from 'react'
import { styleLook } from '@questender/engine/rewards'
import type { Progress } from '@questender/engine/progress'

/** CSS variables for a look that has a `tint` instead of hand-written CSS (a campaign that arrived as data). */
function tintVars(category: string, tint: string): Record<string, string> {
  switch (category) {
    case 'paper':
      return { '--paper': `color-mix(in srgb, ${tint} 10%, var(--panel))` }
    case 'edge':
      return { '--edge': tint }
    case 'dice':
      return { '--die-fill': `color-mix(in srgb, ${tint} 24%, var(--panel))`, '--die-stroke': tint }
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
