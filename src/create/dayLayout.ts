// Plain helpers for the Days section: the month tabs, and framing a page's
// picture in the game's scene box (kept out of the component files).
import { weekday } from '@questender/engine/calendar'
import type { Day, PictureFrame } from '@questender/engine/types'
import { FRAME_RATIOS } from '../ui/imageUrl'
import { pageDates, type DraftPack } from './model'

export interface MonthTab {
  /** 1-12, or 0 for pages without a date yet. */
  month: number
  label: string
  /** Indexes into pack.pages, in order. */
  pages: number[]
  /** Blank cells before the first page, so each falls under its weekday (Monday first, so a weekend page's Saturday and Sunday sit side by side). */
  lead: number
}

const monthName = (m: number) => new Date(Date.UTC(2000, m - 1, 1)).toLocaleString('en', { month: 'long', timeZone: 'UTC' })

/** The campaign's pages grouped by the month they fall in, in page order. */
export function monthTabs(pack: Pick<DraftPack, 'pages' | 'authoredYear'>): MonthTab[] {
  const tabs: MonthTab[] = []
  pack.pages.forEach((d: Day, i) => {
    const m = d.month ?? 0
    let tab = tabs.find((t) => t.month === m)
    if (!tab) {
      const first = pageDates(pack, d)[0]
      tab = { month: m, label: m ? monthName(m) : 'Not dated', pages: [], lead: first ? (weekday(first) + 6) % 7 : 0 }
      tabs.push(tab)
    }
    tab.pages.push(i)
  })
  return tabs
}

/** The classic scene's shape: a page picture without a frame shows in a 2:1 box. */
export const SCENE_RATIO = 2

/** The frame closest to a picture of `ratio` (width / height), so the least of it is cut off. */
export function bestFrame(ratio: number): PictureFrame {
  const off = (f: PictureFrame) => Math.abs(Math.log(ratio / FRAME_RATIOS[f]))
  return (['wide', 'square', 'tall'] as const).reduce((a, b) => (off(b) < off(a) ? b : a))
}

export interface Focus {
  x: number
  y: number
}

/**
 * The part of the picture a scene box of shape `box` shows, in fractions of
 * the whole picture, for a picture of `ratio` (width / height) framed at
 * `focus` (object-fit: cover, object-position: focus).
 */
export function visibleBox(ratio: number, focus: Focus = { x: 50, y: 50 }, box = SCENE_RATIO): { left: number; top: number; width: number; height: number } {
  if (ratio > box) {
    const width = box / ratio
    return { left: ((1 - width) * focus.x) / 100, top: 0, width, height: 1 }
  }
  const height = ratio / box
  return { left: 0, top: ((1 - height) * focus.y) / 100, width: 1, height }
}

/** Which way the framing can move a picture of `ratio` in a box of shape `box`: wider than the box moves sideways, taller moves up and down. */
export function framingAxes(ratio: number, box = SCENE_RATIO): { x: boolean; y: boolean } {
  const close = Math.abs(ratio / box - 1) < 0.01
  return { x: !close && ratio > box, y: !close && ratio < box }
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)))

/** The focus that centres the visible part on a point of the whole picture (fractions 0-1), as far as the edges allow. */
export function focusAt(ratio: number, px: number, py: number, current: Focus = { x: 50, y: 50 }, frame = SCENE_RATIO): Focus {
  const box = visibleBox(ratio, current, frame)
  const along = (p: number, size: number, was: number) => (size >= 1 ? was : clamp(((Math.max(0, Math.min(1 - size, p - size / 2))) / (1 - size)) * 100))
  return { x: along(px, box.width, current.x), y: along(py, box.height, current.y) }
}

/** `focus` moved by `dx`, `dy` percent, kept inside 0-100. */
export const nudge = (focus: Focus | undefined, dx: number, dy: number): Focus => ({ x: clamp((focus?.x ?? 50) + dx), y: clamp((focus?.y ?? 50) + dy) })
