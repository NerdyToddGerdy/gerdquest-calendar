// Pure maths for the share card: sticker transforms, snapping, the cap, the
// month grid and caption suggestions. No DOM, no clock.
import { parseISO, toISO, weekday, type ISODate } from '@questender/engine/calendar'
import type { Sticker } from '@questender/engine/rank'
import { RANK_CONFIG } from '@questender/engine/rankConfig'

export const CARD_W = 1080
export const CARD_H = 1350
export const CAPTION_MAX = 80
export const SCALE_MIN = 0.4
export const SCALE_MAX = 2.5
export const ROTATE_STEP = 15
export const MOVE_STEP = 0.01

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Soft 15 degree steps, kept in -180..180. */
export function snapRotation(deg: number): number {
  const s = Math.round(deg / ROTATE_STEP) * ROTATE_STEP
  const w = ((((s + 180) % 360) + 360) % 360) - 180
  return w === -180 ? 180 : w
}

export function clampSticker(s: Sticker): Sticker {
  return { ...s, x: clamp(s.x, 0, 1), y: clamp(s.y, 0, 1), scale: clamp(s.scale, SCALE_MIN, SCALE_MAX) }
}

export function canAddSticker(stickers: Sticker[], id: string, cap = RANK_CONFIG.stickerCap): boolean {
  return stickers.length < cap && !stickers.some((s) => s.id === id)
}

/** Place a sticker near the middle with a slight random tilt (about +-8 degrees). Over the cap or a repeat: unchanged. */
export function addSticker(stickers: Sticker[], id: string, rand: () => number = Math.random, cap = RANK_CONFIG.stickerCap): Sticker[] {
  if (!canAddSticker(stickers, id, cap)) return stickers
  const n = stickers.length
  const sticker: Sticker = {
    id,
    x: clamp(0.5 + ((n % 4) - 1.5) * 0.08, 0, 1),
    y: clamp(0.5 + (Math.floor(n / 4) - 0.5) * 0.12, 0, 1),
    rotation: Math.round((rand() * 2 - 1) * 8),
    scale: 1,
  }
  return [...stickers, sticker]
}

export function removeSticker(stickers: Sticker[], id: string): Sticker[] {
  return stickers.filter((s) => s.id !== id)
}

export function updateSticker(stickers: Sticker[], id: string, f: (s: Sticker) => Sticker): Sticker[] {
  return stickers.map((s) => (s.id === id ? clampSticker(f(s)) : s))
}

export const moveBy = (s: Sticker, dx: number, dy: number): Sticker => ({ ...s, x: s.x + dx, y: s.y + dy })
export const rotateBy = (s: Sticker, deg: number): Sticker => ({ ...s, rotation: snapRotation(s.rotation + deg) })
export const scaleBy = (s: Sticker, factor: number): Sticker => ({ ...s, scale: Math.round(s.scale * factor * 100) / 100 })

/** Layer order is array order: later stickers sit on top. */
export function reorder(stickers: Sticker[], id: string, dir: 'forward' | 'back'): Sticker[] {
  const i = stickers.findIndex((s) => s.id === id)
  const j = dir === 'forward' ? i + 1 : i - 1
  if (i < 0 || j < 0 || j >= stickers.length) return stickers
  const out = [...stickers]
  ;[out[i], out[j]] = [out[j]!, out[i]!]
  return out
}

/** The caption as it will be kept: collapsed spaces, at most 80 characters. */
export function clampCaption(text: string): string {
  return text.replace(/\s+/g, ' ').slice(0, CAPTION_MAX)
}

/** Spoiler-free captions: where the player is, never what happened. */
export function suggestCaptions(runs: { title: string; pages: number }[], rank: number, rankTitle: string): string[] {
  const out = runs.filter((r) => r.pages > 0).slice(0, 2).map((r) => clampCaption(`Day ${r.pages} of ${r.title}`))
  out.push(clampCaption(`Rank ${rank}, ${rankTitle}`))
  return [...new Set(out)]
}

/** The Monday-first month containing `day`: a label and weeks of ISO dates (null outside the month). */
export function monthGrid(day: ISODate): { year: number; month: number; label: string; weeks: (ISODate | null)[][] } {
  const { year, month } = parseISO(day)
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const lead = (weekday(toISO(year, month, 1)) + 6) % 7
  const cells: (ISODate | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => toISO(year, month, i + 1))]
  while (cells.length % 7) cells.push(null)
  const weeks: (ISODate | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return { year, month, label: `${names[month - 1]} ${year}`, weeks }
}

/** Split a caption into lines of at most `max` characters, on spaces. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const w of text.split(' ')) {
    if (line && (line + ' ' + w).length > max) {
      lines.push(line)
      line = w
    } else line = line ? line + ' ' + w : w
  }
  if (line) lines.push(line)
  return lines
}
