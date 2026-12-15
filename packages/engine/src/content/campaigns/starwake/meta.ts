import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/** Catalog entry: small enough to ship up front. The pages and content load on demand. */
export const STARWAKE_ENTRY: CampaignEntry = {
  id: 'starwake',
  title: 'The Starwake',
  blurb:
    'The star that held the night sky in place has fallen into the sea. Sail the Saltreach for its shards before a corsair-prince cages it. Classic rules.',
  credits: HOUSE_CREDITS,
  authoredYear: 2022,
  rulesetId: 'classic',
  enemyHealth: 1.3,
  pageCount: 313,
  firstDate: '2022-01-01',
  startHero: 'sw_greta',
  heroIds: ['sw_bram', 'sw_isadora', 'sw_kip', 'sw_sel', 'sw_tanu', 'sw_reyna'],
  startItems: { ration: 3, sw_kelptea: 1 },
  rewards: {
    milestones: [7, 30, 100, 200, 365],
    keepsakes: [
      { name: 'Tide pearl', text: 'Small, grey and quietly lit from inside, like a moon seen through fog.' },
      { name: 'Sextant charm', text: 'Brass, no bigger than a thumbnail. Once a week it finds you a better angle.' },
      { name: 'Star-chart scrap', text: 'The corner of a chart, with one star circled twice in a steady hand.' },
      { name: 'Salt-stiff pennant', text: 'It stands out straight even on windless nights.' },
      { name: 'Pocket constellation', text: 'Seven pinpricks in a square of sailcloth, which lines up with the sky just so.' },
    ],
    styles: { paper: { name: 'Night-sea paper' }, dice: { name: 'Tide-pearl dice' }, edge: { name: 'Star-gold edge' } },
    rims: [
      { name: 'Tide-pearl rim', outer: '#eae6f2', inner: '#3fbfae', motif: 'pearl' },
      { name: 'Star-gold rim', outer: '#f3cf62', inner: '#c79a22', motif: 'stars' },
    ],
    emblem: { name: 'Constellation emblem', art: 'compass-star' },
    finish: { name: 'Followed the wake', text: 'You sailed the Starwake to its last page.' },
  },
  theme: {
    scene: 'sw_observatory',
    mood: 'Sea & stars',
    tags: ['Fallen star', 'Island-hopping', 'Corsair rival'],
    color: { light: '#0f7a6c', dark: '#34c2ad' },
    className: 'theme-starwake',
  },
}
