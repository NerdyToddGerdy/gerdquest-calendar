import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/**
 * Catalog entry for the March campaign (#129). Seasonal: it can be started
 * from March 1 until a week after its last page (April 7), always begins on
 * March 1, and comes back every year (see `season` in engine/types.ts).
 * Pack format 2: its Lucky Buttons are the `reroll` item kind.
 */
export const BOTTLEDWIND_ENTRY: CampaignEntry = {
  id: 'bottledwind',
  title: 'The Bottled Wind',
  blurb:
    'Spring has come to Tetherby, the kite-makers’ town, and not a breath of wind came with it: a nervous giant has bottled every breeze in the hills. You are the wind-caller. Find the seven jars, uncork them one page a day, March 1 to 31, and fly the first kite of spring. Modern rules.',
  credits: HOUSE_CREDITS,
  authoredYear: 2027,
  rulesetId: 'modern',
  packFormat: 2,
  enemyHealth: 1.0,
  pageCount: 31,
  firstDate: '2027-03-01',
  heroIds: ['mw_ottoline', 'mw_cuthbert', 'mw_nell', 'mw_aldous'],
  // The wind-caller's kit: a Lucky Button, a ball of kite string and a pocket barometer.
  startItems: { ration: 2, mw_button: 1, mw_string: 1, mw_barometer: 1 },
  season: { month: 3, label: 'March event' },
  // March always has 31 days, so every year reaches every milestone.
  rewards: {
    milestones: [3, 7, 14, 21, 31],
    keepsakes: [
      { name: 'Sprig of first clover', text: 'Three leaves, pressed flat, picked on Long Meadow the morning the seed scattered. It still smells of earth.' },
      { name: 'A Pennyluck’s brass button', text: 'Paid as rent by a sprite who lived in your buttonhole for a week. Once a week, give it a rub and try again.' },
      { name: 'Weathercock’s tail feather', text: 'An iron feather, flaked with rust, that turns very slightly towards whichever way you are going.' },
      { name: 'The heron’s grey plume', text: 'Soft as dusk, from the night the day and the dark were even. It is a little lighter every time you look.' },
      { name: 'The first kite’s tail ribbon', text: 'Red, white and very windblown, cut from the tail of the first kite of spring over Tetherby.' },
    ],
    styles: { paper: { name: 'Kite-paper' }, dice: { name: 'Brass-button dice' }, edge: { name: 'Bunting edge' } },
    rims: [
      { name: 'Weathervane rim', outer: '#2a3a4a', inner: '#c8873a', motif: 'ticks' },
      { name: 'Equinox rim', outer: '#1e2a4a', inner: '#f2d27a', motif: 'diamond' },
    ],
    emblem: { name: 'Corked-jar emblem', art: 'corked-jar' },
    finish: { name: 'The winds come home', text: 'Seven jars, one giant and a whole month of weather, and the first kite of spring went up over Tetherby.' },
  },
  theme: {
    scene: 'mw_town',
    mood: 'March',
    tags: ['Spring winds', 'Kite-flying', 'Seven jars'],
    color: { light: '#2f6a8a', dark: '#8ec8e8' },
    className: 'theme-bottledwind',
  },
}
