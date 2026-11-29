import { BRIGHTWATCH_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { BRIGHTWATCH_CONTENT } from './content'
import { DAYS as DRAFT_DAYS } from './days'
import { OPENINGS } from './days/openings'
import { withOpenings } from '../../openings'

const DAYS = withOpenings(DRAFT_DAYS, OPENINGS)

/** In-world month names, January → December. */
const MONTHS = ['Firstfrost', 'Deepthaw', 'Greenrise', 'Rainmoot', 'Blossomtide', 'Highsun', 'Emberheat', 'Goldwane', 'Harvestmoon', 'Fogfall', 'Lampdark', 'Longnight']

export const brightwatch: Campaign = {
  ...BRIGHTWATCH_ENTRY,
  pages: DAYS,
  content: BRIGHTWATCH_CONTENT,
  calendar: { kind: 'months', months: MONTHS },
}
