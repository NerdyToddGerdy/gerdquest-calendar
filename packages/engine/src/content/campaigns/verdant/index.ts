import { VERDANT_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { VERDANT_CONTENT, VERDANT_LEGACY } from './content'
import { DAYS as DRAFT_DAYS } from './days/index'
import { OPENINGS } from './days/openings'
import { withOpenings } from '../../openings'

const DAYS = withOpenings(DRAFT_DAYS, OPENINGS)

/** The Fernreach calendar: one in-world month per chapter. Chapters 11–12 come later. */
const MONTHS = ['Firstleaf', 'Rootmoon', 'Thawmoon', 'Blossomtide', 'Greenmoon', 'Fenmoon', 'Antlermoon', 'Emberleaf', 'Marrowmoon', 'Ledgermoon', 'Snowroot', 'Longnight']

export const verdant: Campaign = {
  ...VERDANT_ENTRY,
  pages: DAYS,
  content: VERDANT_CONTENT,
  calendar: { kind: 'months', months: MONTHS },
  legacy: VERDANT_LEGACY,
}
