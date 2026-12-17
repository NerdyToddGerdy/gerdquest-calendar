// Wax seal drawings as SVG markup, shared by the day page, the calendar, Keepsakes
// and the share card (which draws them onto a canvas). Pure functions, no ids,
// so many seals can sit in one page. Gold seals are layered: base ring, emblem, accent.

export type SealKind = 'sealed' | 'late' | 'gold'

export interface SealOptions {
  kind: SealKind
  /** Wax colour for a campaign seal (a CSS colour; resolved hex for the canvas). */
  color?: string
  /** Gold seal design id (see engine/rank sealDesigns()). */
  design?: string
  /** Pixel size of the square. */
  size: number
  /** The simplified drawing that reads at 24–32 px (calendar grid, share card). */
  simple?: boolean
}

const BLOB = 'M32 4C42 3 50 8 54 16C60 24 61 38 54 47C49 56 40 61 31 60C20 60 11 55 8 45C3 36 4 23 11 15C16 8 24 5 32 4Z'
const STAR = 'M32 14l5.2 11 12 1.6-8.8 8.3 2.2 11.9L32 40.9 21.4 46.8l2.2-11.9-8.8-8.3 12-1.6z'
const CROWN = 'M18 42V26l8 8 6-12 6 12 8-8v16z'

const clean = (s: string) => s.replace(/["<>&;{}]/g, '')
const g = (layer: string, inner: string) => `<g data-layer="${layer}">${inner}</g>`

function wax(color: string, simple: boolean): string {
  const fill = `style="fill:${color}"`
  return (
    g('base', `<path d="${BLOB}" fill="#000" opacity=".2" transform="translate(1.5 2)"/><path d="${BLOB}" ${fill}/>`) +
    g('emblem', `<circle cx="32" cy="32" r="${simple ? 15 : 18}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="${simple ? 4 : 2.5}"/>`) +
    (simple ? '' : g('accent', '<path d="M16 18C22 10 32 8 40 10" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="9" fill="#000" fill-opacity=".12"/>'))
  )
}

function late(simple: boolean): string {
  return (
    g('base', `<path d="${BLOB}" fill="#b9b6b0" opacity=".75"/>`) +
    g('emblem', `<circle cx="32" cy="32" r="${simple ? 14 : 17}" fill="none" stroke="#7d7a74" stroke-width="${simple ? 3.5 : 2}" ${simple ? '' : 'stroke-dasharray="3 3"'}/>`) +
    (simple ? '' : g('accent', '<circle cx="32" cy="32" r="2.5" fill="#7d7a74"/>'))
  )
}

const GOLD = '#e0b13a'
const GOLD_DARK = '#8a6414'
const INK = '#6b4a0c'

function emblem(design: string, simple: boolean): { emblem: string; accent: string } {
  const sw = simple ? 4 : 2.5
  const line = (d: string) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>`
  switch (design) {
    case 'seal-laurel':
      return {
        emblem: line('M24 44C16 38 16 26 22 20') + line('M40 44C48 38 48 26 42 20'),
        accent: `<circle cx="32" cy="32" r="4" fill="${INK}"/>`,
      }
    case 'seal-crown':
      return {
        emblem: `<path d="${CROWN}" fill="${INK}"/>`,
        accent: `<circle cx="26" cy="25" r="1.8" fill="${GOLD}"/><circle cx="32" cy="20" r="1.8" fill="${GOLD}"/><circle cx="38" cy="25" r="1.8" fill="${GOLD}"/>`,
      }
    case 'seal-starfall':
      return {
        emblem: `<path d="${STAR}" fill="${INK}" transform="translate(-4 -3) scale(.9)"/>`,
        accent: `<circle cx="46" cy="20" r="2" fill="${INK}"/><circle cx="42" cy="32" r="1.4" fill="${INK}"/><circle cx="48" cy="36" r="1.2" fill="${INK}"/>`,
      }
    default:
      return { emblem: `<path d="${STAR}" fill="${INK}"/>`, accent: `<circle cx="32" cy="32" r="21" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="1.5 3"/>` }
  }
}

function gold(design: string, simple: boolean): string {
  const e = emblem(design, simple)
  return (
    g('base', `<circle cx="32" cy="32" r="29" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="${simple ? 4 : 3}"/>` + (simple ? '' : `<circle cx="32" cy="32" r="23.5" fill="none" stroke="${GOLD_DARK}" stroke-width="1.5"/><path d="M12 22A22 22 0 0 1 30 9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>`)) +
    g('emblem', e.emblem) +
    (simple ? '' : g('accent', e.accent))
  )
}

/** A complete <svg> element as a string. */
export function sealSvg(o: SealOptions): string {
  const simple = !!o.simple
  const body = o.kind === 'gold' ? gold(o.design ?? 'classic', simple) : o.kind === 'late' ? late(simple) : wax(clean(o.color ?? '#a33'), simple)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.size}" height="${o.size}" viewBox="0 0 64 64" data-seal="${o.kind}" aria-hidden="true" focusable="false">${body}</svg>`
}
