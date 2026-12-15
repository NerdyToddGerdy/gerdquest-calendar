import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/** Catalog entry: small enough to ship up front. The pages and content load on demand. */
export const EMBER_ROAD_ENTRY: CampaignEntry = {
  id: 'emberroad',
  title: 'The Ember Road',
  blurb:
    'Someone is snuffing the waystones that light the frozen north road. Classic rules: followers, spell points, and a gods-or-gold death table.',
  credits: HOUSE_CREDITS,
  authoredYear: 2022,
  rulesetId: 'classic',
  enemyHealth: 1.4,
  pageCount: 313,
  firstDate: '2022-01-01',
  startHero: 'er_tamsin',
  heroIds: ['er_garrick', 'er_ysolde', 'er_pell', 'er_odalys', 'er_kesh', 'er_wenna'],
  startItems: { ration: 3, er_draught: 1 },
  rewards: {
    milestones: [7, 30, 100, 200, 365],
    keepsakes: [
      { name: 'Waystone chip', text: 'A flake of grey stone that stays faintly warm, however cold the road.' },
      { name: 'Ember-coal pendant', text: 'It glows when you hold it. Once a week it will let you throw again.' },
      { name: 'Frost-lace mitten', text: 'Knitted by someone who plainly expected you to come back for it.' },
      { name: 'Road-worn map case', text: 'Oiled leather, soft as a glove. The creases are in all the right places.' },
      { name: 'Tinderbox of the long road', text: 'It has lit a thousand small fires and has never once failed you.' },
    ],
    styles: { paper: { name: 'Snowfield paper' }, dice: { name: 'Frost dice' }, edge: { name: 'Ember-glow edge' } },
    rims: [
      { name: 'Frost rim', outer: '#bfe6f8', inner: '#5aa7cf', motif: 'snow' },
      { name: 'Ember rim', outer: '#ff9a55', inner: '#c24d17', motif: 'diamond' },
    ],
    emblem: { name: 'Waystone emblem', art: 'waystone' },
    finish: { name: 'Kept the embers', text: 'You walked the Ember Road to its end.' },
  },
  theme: {
    scene: 'er_stonelit',
    mood: 'Winter',
    tags: ['Frozen road', 'Waystones', 'The Long Dark'],
    color: { light: '#bf4a17', dark: '#ee7a42' },
    className: 'theme-winter',
  },
}
