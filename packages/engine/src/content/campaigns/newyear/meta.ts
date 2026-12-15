import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/**
 * Catalog entry for the January campaign (#127). Seasonal: it can be started
 * from January 1 until a week after the last page (February 7), always begins
 * on January 1, and comes back every year (see `season` in engine/types.ts).
 */
export const NEWYEAR_ENTRY: CampaignEntry = {
  id: 'newyear',
  title: 'The Stopped Year',
  blurb:
    'At midnight the great clock of Tickwell struck twelve, and then thirteen. Now the town is stuck in the last night of December, and the old year won’t leave. You are the first-footer: carry the new year in, one page a day, January 1 to 31. Modern rules.',
  credits: HOUSE_CREDITS,
  authoredYear: 2027,
  rulesetId: 'modern',
  pageCount: 31,
  firstDate: '2027-01-01',
  heroIds: ['jy_dunstan', 'jy_hesper', 'jy_merry', 'jy_wenna'],
  // The first-footer's gifts: coal, salt and bread.
  startItems: { ration: 2, jy_coal: 1, jy_salt: 1, jy_bread: 1 },
  season: { month: 1, label: 'New Year event' },
  // 31 pages, one a day, so the milestones fit inside one January.
  rewards: {
    milestones: [3, 7, 14, 21, 31],
    keepsakes: [
      { name: 'First-footer’s coal', text: 'A lump of coal you carried over the first threshold of the year. It is still faintly warm.' },
      { name: 'Spare cog from Old Tolly', text: 'Brass, worn smooth, one tooth chipped. Once a week, give it a turn and try again.' },
      { name: 'Wassail cup', text: 'A wooden cup with apples carved round the rim. It smells of cloves whatever you put in it.' },
      { name: 'Key from the Hall of Last Year', text: 'Small and black, with a label in faded ink: “For a day worth keeping.”' },
      { name: 'First page of the new almanac', text: 'Clean, ruled, and dated January 1. Your three resolutions are written across the top.' },
    ],
    styles: { paper: { name: 'Almanac paper' }, dice: { name: 'Frost-silver dice' }, edge: { name: 'Midnight edge' } },
    rims: [
      { name: 'Clock-face rim', outer: '#efe4c4', inner: '#2a3a6a', motif: 'ticks' },
      { name: 'Midnight-gold rim', outer: '#1c2a5a', inner: '#d9a93a', motif: 'stars' },
    ],
    emblem: { name: 'Thirteenth-bell emblem', art: 'thirteen-bell' },
    finish: { name: 'A new year begun', text: 'The clock struck one, and January finally began.' },
  },
  theme: {
    scene: 'jy_town',
    mood: 'New Year',
    tags: ['A stopped clock', 'Resolutions', 'Wassail & the Wolf Moon'],
    color: { light: '#24407a', dark: '#8fa8e8' },
    className: 'theme-newyear',
  },
}
