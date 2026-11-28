// Page openings: the line that carries the story on from one page to the next.
// Each campaign keeps its openings in its own `openings.ts`, keyed by page id,
// so adding or rewording them never touches the page text and outcome lines
// that saved journals refer to (see engine/saveFormat.ts).
import type { Day, Opening } from '../engine/types'

/** An opening for every way the previous page's fight can end. */
export const afterFight = (prevId: string, won: string, lost: string): Opening[] => [
  { if: `won:${prevId}`, text: won },
  { text: lost },
]

/** Attach openings to pages by id. Throws on an id that isn't a page, so typos fail every test. */
export function withOpenings(days: Day[], openings: Record<string, string | Opening[]>): Day[] {
  const ids = new Set(days.map((d) => d.id))
  for (const id of Object.keys(openings)) if (!ids.has(id)) throw new Error(`Opening for unknown page ${id}`)
  return days.map((d) => {
    const o = openings[d.id]
    if (o === undefined) return d
    return { ...d, opening: typeof o === 'string' ? [{ text: o }] : o }
  })
}
