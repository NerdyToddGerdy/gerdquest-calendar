/**
 * Reads the player's dice look from the page for the 3D dice. Loaded with the
 * dice code (see dice3d.ts), not with the game.
 */
import type { DiceLook } from '@gerdquest/dice'

/** A CSS colour as rgb(), via a 1×1 canvas, so the dice can paint it (color-mix included). */
function solid(css: string, fallback: string): string {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const ctx = c.getContext('2d')
  if (!ctx) return fallback
  ctx.fillStyle = fallback
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

/** A CSS list (`a, b, c`), split at top-level commas only: color-mix(…) keeps its own. */
function splitList(v: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of v) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

const MATERIALS = new Set(['plastic', 'metal', 'wood', 'glass'])

/**
 * The dice look the player has on at `where`. A dice style sets it in CSS:
 *
 *   --die3d-body: the body colour, or a list (each die gets one at random)
 *   --die3d-numbers: the numbers' colour, or a list paired with the bodies
 *   --die3d-material: plastic | metal | wood | glass
 *
 * Without them it falls back to the flat die's colours (--die-fill and
 * --die-stroke), so a style made only for the flat die still comes through.
 */
export function lookAt(where: Element): DiceLook {
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;visibility:hidden;font-family:var(--display)'
  where.append(probe)
  const cs = getComputedStyle(probe)
  // Each colour resolved by the browser (var(), color-mix()), then made plain rgb() for the canvas.
  const resolve = (css: string, fallback: string) => {
    probe.style.color = fallback
    probe.style.color = css
    return solid(getComputedStyle(probe).color, fallback)
  }
  const list = (name: string, fallbackVar: string, fallback: string) => {
    const raw = cs.getPropertyValue(name).trim()
    const items = (raw ? splitList(raw) : [fallbackVar]).map((c) => resolve(c, fallback))
    return items.length === 1 ? items[0] : items
  }
  const numbers = list('--die3d-numbers', 'var(--die-stroke, var(--accent))', '#7a4a12')
  const material = cs.getPropertyValue('--die3d-material').trim()
  const look: DiceLook = {
    body: list('--die3d-body', 'var(--die-fill, var(--panel))', '#f6efe0'),
    numbers,
    // Outlined in the same colour, so the numbers read boldly on the faces.
    outline: numbers,
    material: MATERIALS.has(material) ? (material as DiceLook['material']) : 'plastic',
    font: cs.fontFamily.split(',')[0]?.trim().replace(/^["']|["']$/g, '') || 'Georgia',
  }
  probe.remove()
  return look
}
