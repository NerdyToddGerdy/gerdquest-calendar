// Map choices in the studio: what a click on a page's picture can place, and
// setting an option's spot.
import type { Day, MapSpot } from '@questender/engine/types'

const LETTERS = 'ABCDEFG'

/** What the pin of a step's option shows: its letter in a pick-one step, else the step's number (as in the game). */
export const markOf = (day: Day, step: number, option: number) => ((day.steps[step]?.options.length ?? 0) > 1 ? LETTERS[option]! : String(step + 1))

/** Everything a click on the picture can place: a hidden find (explore days), or any option as a map choice. */
export function placeables(day: Day, explore: boolean): { key: string; label: string; step?: number; option?: number }[] {
  const finds = explore ? [{ key: 'find', label: 'A hidden find' }] : []
  const options = day.steps.flatMap((st, i) =>
    st.options.map((o, j) => ({ key: `${i}-${j}`, label: `Map choice ${markOf(day, i, j)}: ${o.label || '(no label)'}`, step: i, option: j })),
  )
  return [...finds, ...options]
}

/** The day with this option's map spot set (or taken off, with `at` undefined). */
export function withSpot(day: Day, step: number, option: number, at: MapSpot | undefined): Day {
  return {
    ...day,
    steps: day.steps.map((st, i) => (i !== step ? st : { ...st, options: st.options.map((o, j) => (j !== option ? o : { ...o, at })) })),
  }
}
