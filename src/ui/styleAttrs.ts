import type { CSSProperties } from 'react'
import { styleLook } from '@questender/engine/rewards'
import type { GameState } from '@questender/engine/types'

/** CSS variables for a look that has a `tint` instead of hand-written CSS (a campaign that arrived as data). */
function tintVars(category: string, tint: string): Record<string, string> {
  switch (category) {
    case 'paper':
      return { '--paper': `color-mix(in srgb, ${tint} 10%, var(--panel))` }
    case 'edge':
      return { '--edge-shadow': `inset 0 4px 0 ${tint}, inset 0 0 0 1px ${tint}` }
    case 'dice':
      return { '--die-fill': `color-mix(in srgb, ${tint} 24%, var(--panel))`, '--die-stroke': tint }
    default:
      return {}
  }
}

/**
 * data-paper / data-dice / data-edge for a campaign run's chosen looks (CSS in
 * App.css reads them), plus inline CSS variables for looks that only give a tint.
 */
export function styleAttrs(s: Pick<GameState, 'style'>): Record<string, string> & { style?: CSSProperties } {
  const out: Record<string, string> & { style?: CSSProperties } = {}
  let vars: Record<string, string> | undefined
  for (const [category, id] of Object.entries(s.style ?? {})) {
    if (!id) continue
    out[`data-${category}`] = id
    const tint = styleLook(id)?.tint
    if (tint) vars = { ...vars, ...tintVars(category, tint) }
  }
  if (vars) out.style = vars as CSSProperties
  return out
}
