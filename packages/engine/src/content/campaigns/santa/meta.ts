import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/**
 * Catalog entry for the December advent campaign. Seasonal: it can be started
 * from December 1 until a week after Christmas morning, always begins on
 * December 1, and comes back every year (see `season` in engine/types.ts).
 */
export const SANTA_ENTRY: CampaignEntry = {
  id: 'santa',
  title: 'Saving Santa',
  blurb:
    'Santa’s sleigh has come down empty in the snow outside Pinecrook, and something called the Hush wants this year to end in silence. One door a day, December 1 to Christmas morning. Modern rules.',
  credits: HOUSE_CREDITS,
  authoredYear: 2026,
  rulesetId: 'modern',
  enemyHealth: 1.25,
  pageCount: 25,
  firstDate: '2026-12-01',
  heroIds: ['ss_juniper', 'ss_rowan', 'ss_marigold', 'ss_nell'],
  startItems: { ration: 2, ss_cocoa: 1 },
  season: { month: 12, label: 'Holiday event' },
  // 25 doors, one a day, so the milestones fit inside one December.
  rewards: {
    milestones: [3, 7, 12, 18, 25],
    keepsakes: [
      { name: 'Paper snowflake', text: 'Cut from the corner of a letter. No two are the same, and this one is yours.' },
      { name: 'Jingle bell', text: 'It came off the sleigh’s harness. Once a week, give it a shake and try again.' },
      { name: 'Glass icicle ornament', text: 'It catches the firelight and throws it back in little blue sparks.' },
      { name: 'Sixpence’s harness tag', text: 'Dented, silver, and still faintly smelling of carrots.' },
      { name: 'Star from the top of the tree', text: 'A gold paper star with a note on the back in silver ink: Thank you. See you next year.' },
    ],
    styles: { paper: { name: 'Wrapping paper' }, dice: { name: 'Candy-cane dice' }, edge: { name: 'Tinsel edge' } },
    rims: [
      { name: 'Holly rim', outer: '#3f9a5a', inner: '#c8342e', motif: 'leaf' },
      { name: 'Candy-stripe rim', outer: '#f4f0f0', inner: '#d02a32', motif: 'dash' },
    ],
    emblem: { name: 'Star-topper emblem', art: 'star-tree' },
    finish: { name: 'Santa saved', text: 'Christmas morning came, and the bells rang all over the North.' },
  },
  theme: {
    scene: 'ss_village',
    mood: 'Holiday',
    tags: ['Advent doors', 'Snow & sleigh bells', 'Christmas Eve'],
    color: { light: '#b8262e', dark: '#ef5a5a' },
    className: 'theme-holiday',
  },
}
