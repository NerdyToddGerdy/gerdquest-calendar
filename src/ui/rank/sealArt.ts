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
  /** A letter pressed into a full-size campaign seal (the campaign's initial). */
  mark?: string
}

const BLOB = 'M32 4C42 3 50 8 54 16C60 24 61 38 54 47C49 56 40 61 31 60C20 60 11 55 8 45C3 36 4 23 11 15C16 8 24 5 32 4Z'
/** A fuller puddle of wax with a drip or two where it spread past the stamp. */
const PUDDLE = 'M33 2.5C40 2 45 5 49 8.5C53 7 56.5 9 56 12.5C55.7 14.5 54.8 15.6 56 18C61 25 62.5 35 58.5 43C56 48.5 52 52.5 47.5 55.5C47.5 58.5 45.5 61 42.5 60.5C40.5 60.2 39.5 59 38 59.6C33 61.5 26 61.5 20.5 59C15 56.5 10.5 52.5 7.5 47C3 39 2.5 29 6.5 21C5 18 6.5 14.5 10 14C12 13.7 13 14.5 14.5 13C19 7.5 25.5 3 33 2.5Z'
const STAR = 'M32 14l5.2 11 12 1.6-8.8 8.3 2.2 11.9L32 40.9 21.4 46.8l2.2-11.9-8.8-8.3 12-1.6z'
const CROWN = 'M18 42V26l8 8 6-12 6 12 8-8v16z'

const clean = (s: string) => s.replace(/["<>&;{}]/g, '')
const g = (layer: string, inner: string) => `<g data-layer="${layer}">${inner}</g>`

function wax(color: string, simple: boolean, mark?: string): string {
  const fill = `style="fill:${color}"`
  if (simple)
    return (
      g('base', `<path d="${BLOB}" fill="#000" opacity=".2" transform="translate(1.5 2)"/><path d="${BLOB}" ${fill}/>`) +
      g('emblem', '<circle cx="32" cy="32" r="15" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="4"/>')
    )
  // Full size: a puddle of wax with a raised lip lit from the top left (like the dice), and the campaign's initial pressed in.
  const letter = mark ? clean(mark).slice(0, 1).toUpperCase() : ''
  const text = (dx: number, dy: number, paint: string) =>
    `<text x="${32 + dx}" y="${32 + dy}" text-anchor="middle" dominant-baseline="central" font-family="Georgia, 'Times New Roman', serif" font-size="19" font-weight="700" ${paint}>${letter}</text>`
  return (
    g('base', `<path d="${PUDDLE}" fill="#000" opacity=".22" transform="translate(1.6 2.4)"/><path d="${PUDDLE}" ${fill}/><path d="${PUDDLE}" fill="#000" opacity=".1" transform="translate(32 32) scale(.92) translate(-32 -32)"/>`) +
    g(
      'emblem',
      // The lip the stamp pushed up: light on the top left, shade on the bottom right.
      '<circle cx="32" cy="32" r="21" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="3.2" transform="translate(.7 .9)"/>' +
        '<circle cx="32" cy="32" r="21" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="2.2" transform="translate(-.6 -.7)"/>' +
        '<circle cx="32" cy="32" r="18.6" fill="#000" fill-opacity=".14"/>' +
        '<circle cx="32" cy="32" r="15.2" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="1" stroke-dasharray="1.2 2.4"/>' +
        (letter ? text(0.7, 0.9, 'fill="#000" fill-opacity=".35"') + text(-0.5, -0.6, 'fill="#fff" fill-opacity=".3"') + text(0, 0, `${fill} fill-opacity="1"`) : ''),
    ) +
    g('accent', '<path d="M13 22C17 12 26 7 36 7.5" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="47" cy="47" rx="2.2" ry="1.4" fill="#fff" fill-opacity=".25" transform="rotate(-35 47 47)"/>')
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
  const body = o.kind === 'gold' ? gold(o.design ?? 'classic', simple) : o.kind === 'late' ? late(simple) : wax(clean(o.color ?? '#a33'), simple, o.mark)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.size}" height="${o.size}" viewBox="0 0 64 64" data-seal="${o.kind}" aria-hidden="true" focusable="false">${body}</svg>`
}

/**
 * The stamp that presses a seal: a turned wooden handle on a brass head, drawn
 * to sit over the seal (its face at the bottom of the box). Decorative.
 */
export const STAMP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 104" aria-hidden="true" focusable="false">' +
  // Handle: a knob, a neck and a collar, in polished wood.
  '<ellipse cx="32" cy="14" rx="13" ry="12" fill="#6b3f1d"/><ellipse cx="28" cy="10" rx="5" ry="3.5" fill="#fff" fill-opacity=".28"/>' +
  '<path d="M26 24h12l2 30H24z" fill="#5a3416"/><path d="M28 25h3l-1 28h-3z" fill="#fff" fill-opacity=".16"/>' +
  '<rect x="18" y="52" width="28" height="7" rx="3" fill="#7a4a22"/>' +
  // Brass head, its face flat at the bottom.
  '<path d="M14 60h36l3 30H11z" fill="#b8892c"/><path d="M14 60h36l1 6H13z" fill="#e3bd5c"/>' +
  '<path d="M16 66h5l-1.5 24h-5z" fill="#fff" fill-opacity=".3"/><path d="M45 66h4l2 24h-5z" fill="#000" fill-opacity=".18"/>' +
  '<rect x="9" y="89" width="46" height="5" rx="1.5" fill="#8f6a1f"/>' +
  '</svg>'
