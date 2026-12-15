import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/** Catalog entry: small enough to ship up front. The pages and content load on demand. */
export const VERDANT_ENTRY: CampaignEntry = {
  id: 'verdant',
  title: 'The Verdant Accord',
  blurb:
    'The city in the ancient stump must return the Seedcrown to the forest this year, and the Crown is gone. One chapter a month, and every chapter’s ending is remembered. Classic rules.',
  credits: HOUSE_CREDITS,
  authoredYear: 2022,
  rulesetId: 'classic',
  enemyHealth: 1.25,
  pageCount: 260,
  chaptersWritten: 10,
  chaptersPlanned: 12,
  firstDate: '2022-01-01',
  startHero: 'va_agathe',
  heroIds: ['va_brannoc', 'va_sorrel', 'va_pip', 'va_aldous', 'va_kestrel', 'va_odo'],
  startItems: { ration: 3, va_fernleaf: 1 },
  // A partial year (chapters 1–10), so milestones stop at 200. Switch to [7, 30, 100, 200, 365] when all 12 chapters exist.
  rewards: {
    milestones: [7, 30, 100, 150, 200],
    keepsakes: [
      { name: 'Acorn cap', text: 'Someone drilled a hole in it and threaded a bit of green wool. It has been a lucky charm ever since.' },
      { name: 'Charm of three leaves', text: 'Pressed flat and stitched between wax paper. Once a week it lets you try again.' },
      { name: 'Carter’s wax tablet', text: 'Scratched with tallies and a small drawing of a very patient ox.' },
      { name: 'Moss-stitched purse', text: 'It stays damp in the driest summer and has never once been empty of crumbs.' },
      { name: 'Seal of the green road', text: 'A wax seal pressed with a leaf. Doors open a little easier for it.' },
    ],
    styles: { paper: { name: 'Leaf-pressed paper' }, dice: { name: 'Acorn dice' }, edge: { name: 'Moss edge' } },
    rims: [
      { name: 'Moss rim', outer: '#9fd069', inner: '#4a7a1e', motif: 'leaf' },
      { name: 'Bark rim', outer: '#a6743c', inner: '#5f3d1c', motif: 'ticks' },
    ],
    emblem: { name: 'Green-leaf emblem', art: 'leaf' },
    finish: { name: 'Green to the end', text: 'You finished every page of the Verdant Accord.' },
  },
  theme: {
    scene: 'va_city',
    mood: 'Forest & city',
    tags: ['Ancient pact', 'Caravans & riddles', 'Legacy chapters'],
    color: { light: '#4a7a1e', dark: '#8fc45a' },
    className: 'theme-verdant',
  },
}
