import { TUTORIAL_ENTRY } from './meta'
import type { Campaign } from '../../../engine/types'
import { DAYS } from './days/index'

export const tutorial: Campaign = {
  ...TUTORIAL_ENTRY,
  pages: DAYS,
}
