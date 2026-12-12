// Map choices (pack format 4): options with a spot (`at`) show as pins on the
// page's picture. A pin is only another way to press the option's button, so
// it follows the same rules: it shows when the button shows, and can be
// picked when the button can.
import { meetsRequirement, optionShown, stepAvailable } from '@questender/engine/state'
import type { Day, GameState, Option } from '@questender/engine/types'

export interface MapPlace {
  /** Percent from the left and top of the picture. */
  x: number
  y: number
  /** What the pin shows: the option's letter in a pick-one step, else the step's number. */
  mark: string
  label: string
  /** Already picked on this page. */
  visited: boolean
  disabled: boolean
  onPick: () => void
}

/** The pins for a page: one per shown option that has a spot. */
export function mapPlaces(state: GameState, day: Day, letters: string, choose: (step: number, option: number, opt: Option) => void): MapPlace[] {
  const chosenSteps = state.progress.steps
  return day.steps.flatMap((step, si) => {
    const chosen = chosenSteps[si] ?? null
    const available = stepAvailable(state, si)
    const shownIdx = step.options.flatMap((o, i) => (optionShown(state, o) ? [i] : []))
    const pickOne = shownIdx.length > 1
    return step.options.flatMap((opt, oi): MapPlace[] => {
      if (!opt.at || !shownIdx.includes(oi)) return []
      // Once a step is picked, only the place that was chosen stays on the map.
      if (chosen !== null && chosen !== oi) return []
      const locked = !meetsRequirement(state, opt.requires)
      return [{
        x: opt.at.x,
        y: opt.at.y,
        mark: pickOne ? letters[shownIdx.indexOf(oi)]! : String(si + 1),
        label: opt.label,
        visited: chosen === oi,
        disabled: chosen !== null || !available || locked,
        onPick: () => choose(si, oi, opt),
      }]
    })
  })
}
