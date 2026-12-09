import { BOTTLEDWIND_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { BOTTLEDWIND_CONTENT } from './content'
import { DAYS } from './days/index'

export const bottledwind: Campaign = {
  ...BOTTLEDWIND_ENTRY,
  pages: DAYS,
  content: BOTTLEDWIND_CONTENT,
}
