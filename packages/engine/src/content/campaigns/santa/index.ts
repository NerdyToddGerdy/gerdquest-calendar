import { SANTA_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { SANTA_CONTENT } from './content'
import { DAYS } from './days/index'

export const santa: Campaign = {
  ...SANTA_ENTRY,
  pages: DAYS,
  content: SANTA_CONTENT,
  /** An advent calendar counts doors, not dates: "The 1st door" … "Christmas morning". */
  calendar: { kind: 'doors', last: 'Christmas morning' },
}
