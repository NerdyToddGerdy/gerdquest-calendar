// Pack format versions (issue #3).
//
// A campaign pack can come from storage long after the app that reads it was
// built: a purchased pack is written once and read by every app version still
// in players' browsers. A pack says which format it needs (`packFormat`,
// default 1) and which ruleset it plays by (`rulesetId`). An app refuses a pack
// whose format is newer than its own PACK_FORMAT, or whose ruleset it doesn't
// have, and asks the player to update instead of failing on unknown fields.
//
// Bump PACK_FORMAT, and set `packFormat` in the packs that need it, whenever a
// pack can use something an older engine can't run: a new page kind, effect
// type, step option, content kind or ruleset.
//
// Format 2 (0.45.0): the `reroll` item kind (a carried luck token).
// Format 3 (0.50.0): page images (`image`) and achievements as data
// (`achievements`), written by the campaign studio.
// Format 4 (0.53.0): map choices (an option's `at`, a spot on the page's picture)
// and the studio's `weekendPages` setting.
// Format 5 (0.56.0, 0.57.0): a page picture's framing: `image.frame`, the
// scene box's shape (wide 16:9, square or tall 3:4; else the classic 2:1),
// and `image.focus`, the point the crop keeps in view.
// Format 6 (0.78.0): friends standing in a page's scene (`content.friends` and
// a page's `friends`), and a foe marked as a `boss`.
// Format 7 (0.79.0): a friend the hero rides in a page's scene (a page's
// `mount`), and where the rider sits (a friend's `seat`).
// Format 8 (0.80.0): weather moving over a page's scene (a page's `weather`).
// Format 9 (0.81.0): other pictures for a page (`imageIf`), each shown when what
// happened earlier in the run calls for it.
//
// The second rule keeps saves safe across pack updates: a run stores page
// indexes, so a new version of a pack must keep every existing page at the same
// index and date. Pages may be added at the end; text may change (the journal's
// content-version stamp handles that). layoutProblems() checks this.
import { RULESETS } from './ruleset'

/** The newest pack format this engine can run. */
export const PACK_FORMAT = 9

/** Why this app can't run a pack (empty if it can). Looks only at `packFormat` and `rulesetId`. */
export function tooNewProblems(data: unknown): string[] {
  if (!data || typeof data !== 'object') return []
  const { packFormat, rulesetId } = data as { packFormat?: unknown; rulesetId?: unknown }
  const out: string[] = []
  if (typeof packFormat === 'number' && packFormat > PACK_FORMAT) out.push(`packFormat: needs format ${packFormat}; this app reads up to ${PACK_FORMAT}`)
  if (typeof rulesetId === 'string' && !Object.hasOwn(RULESETS, rulesetId)) out.push(`rulesetId: this app has no "${rulesetId}" ruleset`)
  return out
}

/** What a pack update must keep the same, from a whole pack or a manifest. */
export interface PackLayout {
  id: string
  firstDate: string
  rulesetId: string
  /** Authored [month, day, span] of every page, in order. */
  dates: [number, number, number][]
}

const fmt = ([m, d, span]: [number, number, number]) => `${m}/${d}${span > 1 ? ` (+${span - 1})` : ''}`

/**
 * What would break existing saves if `next` replaced `prev`: a changed id,
 * first date or ruleset, a page that moved to another date, or a page removed.
 * Adding pages after the last one is fine.
 */
export function layoutProblems(prev: PackLayout, next: PackLayout): string[] {
  const out: string[] = []
  for (const k of ['id', 'firstDate', 'rulesetId'] as const) if (prev[k] !== next[k]) out.push(`${k} changed from "${prev[k]}" to "${next[k]}"`)
  if (next.dates.length < prev.dates.length) out.push(`has ${next.dates.length} pages, but the previous version had ${prev.dates.length}; pages can be added at the end, never removed`)
  const n = Math.min(prev.dates.length, next.dates.length)
  for (let i = 0; i < n; i++) {
    const a = prev.dates[i]!
    const b = next.dates[i]!
    if (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2]) {
      out.push(`page ${i + 1} moved from ${fmt(a)} to ${fmt(b)}; existing pages must keep their index and date`)
      if (out.length >= 10) break
    }
  }
  return out
}
