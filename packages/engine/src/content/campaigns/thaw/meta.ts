import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/**
 * Catalog entry for the February campaign (#128). Seasonal: it can be started
 * from February 1 until a week after its last page (March 7), always begins on
 * February 1, and comes back every year (see `season` in engine/types.ts).
 * `pageCount` counts the 28 regular pages; the pack carries a 29th page that
 * only exists in leap years (`season.leapDayPage`, see `pageTotal`).
 */
export const THAW_ENTRY: CampaignEntry = {
  id: 'thaw',
  title: 'Letters Before the Thaw',
  blurb:
    'On the last night of February a hard frost will seal Sallow Pass until next winter, and the valley’s post sack was stolen on the way in. You are the winter post-rider: deliver twelve letters of every kind, one page a day, February 1 to 28 (and a secret extra page in leap years). Modern rules.',
  credits: HOUSE_CREDITS,
  authoredYear: 2027,
  rulesetId: 'modern',
  enemyHealth: 1.1,
  pageCount: 28,
  firstDate: '2027-02-01',
  heroIds: ['lt_pip', 'lt_odalys', 'lt_wendell', 'lt_ione'],
  // The post-rider's kit: a candle stub, a spare seal and a flask of soup.
  startItems: { ration: 2, lt_candle: 1, lt_seal: 1, lt_soup: 1 },
  season: { month: 2, label: 'February event', leapDayPage: true },
  // Milestones end at day 28 so every year reaches all of them.
  rewards: {
    milestones: [3, 7, 14, 21, 28],
    keepsakes: [
      { name: 'Sealed envelope', text: 'Cream paper, a dab of red wax, and nothing written on it yet. It is waiting for a good reason.' },
      { name: 'Post-rider’s spare horseshoe', text: 'Worn bright on one side. Once a week, give it a rub and try again.' },
      { name: 'Pressed valentine', text: 'A paper heart, folded very small, from a baker who thinks nobody knows.' },
      { name: 'Pass-keeper’s key', text: 'Long, cold and iron, with a tag in careful writing: “For whoever is brave enough to open up.”' },
      { name: 'The first thaw-drop', text: 'One bead of meltwater that will not freeze or fall. It shines a little, like a promise.' },
    ],
    styles: { paper: { name: 'Envelope paper' }, dice: { name: 'Sealing-wax dice' }, edge: { name: 'Frost-lace edge' } },
    rims: [
      { name: 'Postmark rim', outer: '#efe4d0', inner: '#9a2f3f', motif: 'dash' },
      { name: 'Lantern-gold rim', outer: '#27304a', inner: '#e0b04a', motif: 'dots' },
    ],
    emblem: { name: 'Thaw-bell emblem', art: 'thaw-bell' },
    finish: { name: 'The pass opens', text: 'The thaw-bell rang, the pass stayed open, and every letter found its way.' },
  },
  theme: {
    scene: 'lt_postoffice',
    mood: 'February',
    tags: ['Winter post', 'Love letters', 'The thaw-bell'],
    color: { light: '#8a2f45', dark: '#e8909e' },
    className: 'theme-thaw',
  },
}
