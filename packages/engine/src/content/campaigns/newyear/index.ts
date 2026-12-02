import { NEWYEAR_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { NEWYEAR_CONTENT } from './content'
import { DAYS } from './days/index'

export const newyear: Campaign = {
  ...NEWYEAR_ENTRY,
  pages: DAYS,
  content: NEWYEAR_CONTENT,
}
