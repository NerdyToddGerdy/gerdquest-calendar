// Releasing a pack by date (issue #3, step 2).
//
// A paid campaign's pack never reaches the browser whole. The server cuts it
// down to the pages a run has unlocked, and sends that: a "released pack".
// Rule: the browser is never sent more than the pages unlocked so far.
//
// A released pack is a manifest (see packChunks.ts) without the month file list,
// plus the bodies of pages 0…released−1. Every other page is a stub carrying
// only its date, so the engine sees the full calendar but no future text.
// Content goes the same way: heroes and abilities always (a run picks its hero
// on page 1), but items, foes, friends, party members, ships, crew, upgrades and legacy
// marks only once a released page, or the catalog entry itself, names them, so
// a late boss's name and description stay on the server until its page opens.
import { pageLayout, type PackManifest } from './packChunks'
import { packVersion } from './packVersion'
import type { Campaign, ContentPack, Day } from './types'

export interface ReleasedPack extends Omit<PackManifest, 'format' | 'months'> {
  format: 'released'
  /** How many pages (from the first) have their bodies here. */
  released: number
  /** Bodies of pages 0…released−1. */
  pages: Day[]
}

/** Every string anywhere in `x` (ids are strings; collecting them all is simpler than knowing every field). */
function strings(x: unknown, out: Set<string>): Set<string> {
  if (typeof x === 'string') out.add(x)
  else if (Array.isArray(x)) for (const v of x) strings(v, out)
  else if (x && typeof x === 'object') for (const v of Object.values(x)) strings(v, out)
  return out
}

/** Content kinds held back until a released page names them. Heroes and abilities always go. */
const GATED = ['items', 'enemies', 'members', 'ships', 'crew', 'upgrades', 'craft', 'friends'] as const

/**
 * The pack a run may have: page bodies 0…through (clamped to the pack), and
 * only the content and legacy marks those pages or the catalog entry name.
 * `through` is the last unlocked index (−1 for none).
 */
export function releasePack(c: Campaign, through: number): ReleasedPack {
  const released = Math.max(0, Math.min(c.pages.length, through + 1))
  const { pages, content, legacy, ...entry } = c
  const shown = pages.slice(0, released)
  const named = strings(shown, strings([entry.startItems && Object.keys(entry.startItems), entry.lootTable, entry.heroIds, entry.startHero], new Set()))
  let kept: ContentPack | undefined
  if (content) {
    kept = { ...content }
    for (const kind of GATED) {
      const defs = content[kind] as { id: string }[] | undefined
      if (defs) (kept as Record<string, unknown>)[kind] = defs.filter((d) => named.has(d.id))
    }
  }
  let lastFight = -1
  pages.forEach((p, i) => {
    if (p.combat) lastFight = i
  })
  return {
    ...entry,
    ...(kept ? { content: kept } : {}),
    ...(legacy ? { legacy: legacy.filter((l) => named.has(l.id)) } : {}),
    format: 'released',
    stamp: packVersion(c),
    dates: pageLayout(c),
    lastFight,
    released,
    pages: shown,
  }
}
