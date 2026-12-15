import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/** Catalog entry: small enough to ship up front. The pages and content load on demand. */
export const BRIGHTWATCH_ENTRY: CampaignEntry = {
  id: 'brightwatch',
  title: 'The Lamp at Brightwatch',
  blurb:
    'Six wardens, one week each, and the fog that never quite leaves the Lantern Marches. Then you choose who carries the lamp out to sea.',
  credits: HOUSE_CREDITS,
  authoredYear: 2024,
  rulesetId: 'modern',
  enemyHealth: 1.25,
  pageCount: 314,
  firstDate: '2024-01-01',
  heroIds: ['wren', 'isolde', 'corin', 'bw-ottilie', 'bw-hask', 'bw-jory'],
  startHero: 'wren',
  rewards: {
    milestones: [7, 30, 100, 200, 365],
    keepsakes: [
      { name: 'Sea-glass shard', text: 'Green, smooth and warm from your pocket. The tide gave it up on a quiet morning.' },
      { name: 'Brass lens cap', text: 'The harbourmaster says it earns you a second look. Once a week, it will give you one.' },
      { name: 'Fog bell', text: 'A bell the size of a thimble. It only rings when the weather is about to turn kind.' },
      { name: 'Annotated tide table', text: 'Someone has pencilled come back tomorrow beside every line.' },
      { name: 'Lamp-glass medal', text: 'Cut from a spare lens: a whole year caught in one bright facet.' },
    ],
    styles: { paper: { name: 'Fog chart' }, dice: { name: 'Sea-glass dice' }, edge: { name: 'Lamp-gold edge' } },
    rims: [
      { name: 'Lamp-gold rim', outer: '#f0c25a', inner: '#b9812a', motif: 'dots' },
      { name: 'Sea-glass rim', outer: '#6fd3b4', inner: '#2f9c84', motif: 'waves' },
    ],
    emblem: { name: 'Lighthouse emblem', art: 'lighthouse' },
    finish: { name: 'The lamp stayed lit', text: 'You saw the Lamp at Brightwatch through to its last page.' },
  },
  theme: {
    scene: 'harbor',
    mood: 'Ocean',
    tags: ['Lighthouse', 'Fog & tides', 'Sea voyage'],
    color: { light: '#1c6f9c', dark: '#4fa3c7' },
    className: 'theme-ocean',
  },
}
