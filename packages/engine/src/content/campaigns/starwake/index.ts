import { STARWAKE_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { STARWAKE_CONTENT } from './content'
import { DAYS as DRAFT_DAYS } from './days/index'
import { OPENINGS } from './days/openings'
import { withOpenings } from '../../openings'

const DAYS = withOpenings(DRAFT_DAYS, OPENINGS)

/** The Saltreach calendar: one in-world month per chapter. Skymoon, Mendmoon and Longnight carry the voyage home. */
const MONTHS = ['Driftmoon', 'Brinemoon', 'Galemoon', 'Reedmoon', 'Stillmoon', 'Deepmoon', 'Thundermoon', 'Gearmoon', 'Rimmoon', 'Skymoon', 'Mendmoon', 'Longnight']

function inWorldDate(i: number): string {
  const d = DAYS[i]
  if (!d?.month || !d.day) return `Driftmoon ${i + 1}`
  const m = MONTHS[d.month - 1]
  return d.span === 2 ? `${m} ${d.day}–${d.day + 1}` : `${m} ${d.day}`
}

export const starwake: Campaign = {
  ...STARWAKE_ENTRY,
  pages: DAYS,
  content: STARWAKE_CONTENT,
  inWorldDate,
}
