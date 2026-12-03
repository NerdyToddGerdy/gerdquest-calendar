import { THAW_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { THAW_CONTENT } from './content'
import { DAYS } from './days/index'

export const thaw: Campaign = {
  ...THAW_ENTRY,
  pages: DAYS,
  content: THAW_CONTENT,
}
