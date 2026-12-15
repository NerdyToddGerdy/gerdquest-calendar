import type { CampaignEntry } from '../../../engine/types'
import { HOUSE_CREDITS } from '../../credits'

/** Catalog entry: small enough to ship up front. The pages and content load on demand. */
export const HALCYON_ENTRY: CampaignEntry = {
  id: 'halcyon',
  title: 'The Halcyon Debt',
  blurb:
    'A courier, a stolen data core, and a dented long-hauler racing a pirate captain across the Shoal.',
  credits: HOUSE_CREDITS,
  authoredYear: 2023,
  rulesetId: 'frontier',
  enemyHealth: 1.22,
  pageCount: 313,
  firstDate: '2023-01-01',
  // Pages 0–5 (Sun Jan 1 – Fri Jan 6) are the prologue; the lottery starts after.
  prologuePages: 6,
  startHero: 'hd_juniper',
  heroIds: ['hd_tamsin', 'hd_brask', 'hd_ilse', 'hd_kit', 'hd_ash', 'hd_seren'],
  startItems: { ration: 2, hd_medgel: 1 },
  rewards: {
    milestones: [7, 30, 100, 200, 365],
    keepsakes: [
      { name: 'Cracked credit chip', text: 'Worth nothing now, and you would not part with it for anything.' },
      { name: 'Lucky bolt', text: 'Pulled from a hull that should have failed. Once a week it lets you roll again.' },
      { name: 'Hologram postcard', text: 'A dockside view that flickers whenever somebody laughs nearby.' },
      { name: 'Dock-pass stamp', text: 'Every port in the arm has pressed its mark on this one square of card.' },
      { name: 'Zeroed ledger stub', text: 'A scrap of ledger that finally reads nothing owed, in very small print.' },
    ],
    styles: { paper: { name: 'Star-chart paper' }, dice: { name: 'Hologram dice' }, edge: { name: 'Neon edge' } },
    rims: [
      { name: 'Neon rim', outer: '#d58cff', inner: '#6a45c4', motif: 'dash' },
      { name: 'Starfield rim', outer: '#5d7bd8', inner: '#241a4d', motif: 'stars' },
    ],
    emblem: { name: 'Ringed-planet emblem', art: 'ringed-planet' },
    finish: { name: 'Paid in full', text: 'The Halcyon Debt is closed.' },
  },
  theme: {
    scene: 'space',
    mood: 'Space',
    tags: ['Starship', 'Debts & pirates', 'Dogfights'],
    color: { light: '#6a45c4', dark: '#a98cf0' },
    className: 'theme-space',
  },
}
