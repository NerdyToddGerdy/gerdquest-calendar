import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/**
 * Catalog entry for the tutorial (#149): a week of seven short pages that
 * shows one of each kind of page the engine supports. It is the one campaign
 * that starts in the past (see `tutorial` in engine/types.ts), so the whole
 * week can be played in one sitting. It reuses the base heroes, foe and items,
 * so it brings no content of its own.
 */
export const TUTORIAL_ENTRY: CampaignEntry = {
  id: 'tutorial',
  title: 'A Week at the Desk',
  blurb:
    'A practice week with Tack, a drawing-pin who keeps the Calendar. Seven pages, one of every kind, all open so you can play them in one sitting. Modern rules.',
  credits: HOUSE_CREDITS,
  authoredYear: 2027,
  rulesetId: 'modern',
  pageCount: 7,
  firstDate: '2027-01-01',
  tutorial: true,
  // A placeholder hero: page one lets you choose your own.
  startHero: 'wren',
  startItems: { ration: 2, mendwater: 1 },
  theme: {
    scene: 'tower',
    mood: 'Tutorial',
    tags: ['Seven pages', 'One of each kind'],
    color: { light: '#5a6b2a', dark: '#b6c97a' },
  },
}
