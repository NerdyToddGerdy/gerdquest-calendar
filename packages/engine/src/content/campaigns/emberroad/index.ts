import { EMBER_ROAD_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { EMBER_ROAD_CONTENT } from './content'
import { DAYS as DRAFT_DAYS } from './days/index'
import { OPENINGS } from './days/openings'
import { withOpenings } from '../../openings'

const DAYS = withOpenings(DRAFT_DAYS, OPENINGS)

/** The northern calendar: one in-world month per real month. */
const MONTHS = ['Hearthmoon', 'Deepsnow', 'Thawing', 'Seedtide', 'Blossom', 'Highsun', 'Haymoon', 'Harvest', 'Ashfall', 'Leafdrop', 'Frostcall', 'Longnight']

export const emberRoad: Campaign = {
  ...EMBER_ROAD_ENTRY,
  pages: DAYS,
  content: EMBER_ROAD_CONTENT,
  calendar: { kind: 'months', months: MONTHS },
}
