// The share card as one SVG string, so the preview and the exported PNG are
// drawn by the same code. Pure: pieces (token, seals, sticker art) arrive as SVG strings.
import type { ISODate } from '@questender/engine/calendar'
import { CARD_H, CARD_W, wrapText } from './cardModel'

export const SHARE_URL = 'https://calendar.nerdygerdy.net/'
const INK = '#2a2118'
const MUTED = '#6f6250'
const PAPER = '#fbf6ea'
const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
export const STICKER_BASE = 170

/** The theme variables the token drawing uses, fixed so the card looks the same in light and dark. */
const CARD_VARS: Record<string, string> = { '--accent': '#9b5a1a', '--panel': PAPER, '--text': INK, '--line': '#d8cdb6' }

/** Replace var(--x) with the card's fixed colours (a canvas image cannot see the page's CSS). */
export function resolveVars(svg: string): string {
  return svg.replace(/var\((--[\w-]+)(?:,\s*([^)]*))?\)/g, (_m, name: string, fb?: string) => CARD_VARS[name] ?? fb?.trim() ?? '#8796a3')
}

/** Make ids unique per embedded drawing (several tokens can share generated ids). */
export function uniqueIds(svg: string, prefix: string): string {
  return svg.replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`)
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** #rrggbb mixed toward the paper colour; unknown values fall back to paper. */
export function paperFrom(tint: string | null): string {
  const m = tint && /^#([0-9a-f]{6})$/i.exec(tint)
  if (!m) return PAPER
  const n = parseInt(m[1]!, 16)
  const p = parseInt(PAPER.slice(1), 16)
  const mix = (sh: number) => Math.round((((n >> sh) & 255) * 0.16 + ((p >> sh) & 255) * 0.84))
  return `#${[16, 8, 0].map((sh) => mix(sh).toString(16).padStart(2, '0')).join('')}`
}

const FRAMES: Record<string, string> = { 'frame-bronze': '#b0763a', 'frame-silver': '#aeb4be', 'frame-gold': '#d6a529' }

export interface CardInput {
  rank: number
  rankTitle: string
  frame: string | null
  tokenSvg: string
  monthLabel: string
  weeks: (ISODate | null)[][]
  /** The seal drawing for a day (a full <svg> sized 64), or null. */
  sealFor(day: ISODate): string | null
  stats: { pages: number; finished: number; best: number }
  /** Background tint of the chosen look, or null for plain paper. */
  tint: string | null
  stickers: { x: number; y: number; rotation: number; scale: number; svg: string }[]
  caption: string
}

const text = (x: number, y: number, size: number, s: string, o: { weight?: number; fill?: string; anchor?: string; font?: string } = {}) =>
  `<text x="${x}" y="${y}" font-family="${o.font ?? SANS}" font-size="${size}" font-weight="${o.weight ?? 400}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}">${esc(s)}</text>`

const embed = (svg: string, x: number, y: number, size: number, prefix: string) =>
  `<g transform="translate(${x} ${y})">${uniqueIds(resolveVars(svg), prefix).replace(/^<svg\b([^>]*)>/, (_m, a: string) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="${size}" height="${size}">`)}</g>`

export function cardSvg(c: CardInput): string {
  const o: string[] = []
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" width="${CARD_W}" height="${CARD_H}">`)
  o.push(`<rect width="${CARD_W}" height="${CARD_H}" fill="${paperFrom(c.tint)}"/><rect x="24" y="24" width="${CARD_W - 48}" height="${CARD_H - 48}" rx="28" fill="none" stroke="${INK}" stroke-opacity="0.22" stroke-width="3"/>`)
  // Header
  o.push(embed(c.tokenSvg, 70, 70, 190, 't-'))
  const ring = c.frame ? (FRAMES[c.frame] ?? '#d6a529') : null
  if (ring) o.push(`<circle cx="165" cy="165" r="100" fill="none" stroke="${ring}" stroke-width="10"/>`)
  o.push(text(310, 150, 84, `Rank ${c.rank}`, { weight: 700, font: SERIF }), text(310, 215, 46, c.rankTitle, { fill: MUTED, font: SERIF }))
  // Month
  o.push(text(CARD_W / 2, 335, 54, c.monthLabel, { anchor: 'middle', weight: 700, font: SERIF }))
  const x0 = 80
  const cw = (CARD_W - 160) / 7
  ;['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => o.push(text(x0 + cw * i + cw / 2, 385, 26, d, { anchor: 'middle', fill: MUTED, weight: 600 })))
  c.weeks.forEach((week, r) =>
    week.forEach((day, i) => {
      if (!day) return
      const x = x0 + cw * i
      const y = 405 + r * 100
      o.push(`<rect x="${x + 3}" y="${y + 3}" width="${cw - 6}" height="94" rx="12" fill="${INK}" fill-opacity="0.04"/>`)
      o.push(text(x + 12, y + 28, 22, String(Number(day.slice(8))), { fill: MUTED }))
      const seal = c.sealFor(day)
      if (seal) o.push(embed(seal, x + cw / 2 - 31, y + 24, 62, `s${r}${i}-`))
    }),
  )
  // Caption
  const lines = wrapText(c.caption, 46)
  lines.slice(0, 2).forEach((l, i) => o.push(text(CARD_W / 2, 1065 + i * 42, 34, l, { anchor: 'middle', font: SERIF })))
  // Footer
  const stat = [
    [c.stats.pages, 'pages played'],
    [c.stats.finished, 'campaigns finished'],
    [c.stats.best, 'best 7-day run'],
  ] as const
  stat.forEach(([n, label], i) => {
    const cx = 80 + (920 / 3) * i + 920 / 6
    o.push(text(cx, 1176, 56, String(n), { anchor: 'middle', weight: 700, font: SERIF }), text(cx, 1212, 24, label, { anchor: 'middle', fill: MUTED }))
  })
  o.push(`<circle cx="104" cy="1272" r="16" fill="#9b5a1a"/><circle cx="104" cy="1272" r="8" fill="none" stroke="${PAPER}" stroke-width="3"/>`)
  o.push(text(134, 1282, 32, 'GerdQuest Calendar', { weight: 700, font: SERIF }), text(CARD_W - 80, 1282, 28, 'calendar.nerdygerdy.net', { anchor: 'end', fill: MUTED }))
  // Stickers, in layer order
  c.stickers.forEach((s, i) => {
    const size = STICKER_BASE
    o.push(`<g transform="translate(${s.x * CARD_W} ${s.y * CARD_H}) rotate(${s.rotation}) scale(${s.scale}) translate(${-size / 2} ${-size / 2})">${embed(s.svg, 0, 0, size, `k${i}-`)}</g>`)
  })
  o.push('</svg>')
  return o.join('')
}
