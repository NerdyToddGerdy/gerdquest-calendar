// Length-of-play rewards, one set per campaign run. A run's days played (distinct
// dates on which one of its pages was completed; catch-up days count, streaks
// don't) unlock themed keepsakes and looks. Everything here is derived from the
// run's own days, so it travels with that run's save and export, and a deleted
// run takes its rewards with it. Original names and flavour only.
//
// Each campaign's rewards are data on its catalog entry (`rewards` in meta.ts,
// see CampaignRewards in types.ts), so a campaign that arrives as data brings
// its own. This module turns that data into keepsakes and looks.
import { listCatalog } from './campaign'
import type { CampaignEntry, CampaignRewards, StyleLook } from './types'

/**
 * Cosmetics form a small registry: { id, campaignId, category, days, name, hint }.
 * Each run stores its choice as a map category -> cosmetic id (GameState.style).
 * A new category (say 'avatar' or 'border') means adding a label here, a field
 * in CampaignRewards.styles and a renderer in the web app; no save migration is needed.
 */
export type StyleCategory = 'paper' | 'dice' | 'edge' | (string & {})
export const STYLE_CATEGORIES: StyleCategory[] = ['paper', 'dice', 'edge']
export const STYLE_LABELS: Record<string, string> = { paper: 'Page paper', dice: 'Dice', edge: 'Page edge' }

export interface Keepsake {
  id: string
  name: string
  text: string
  /** Days played in the run needed to earn it. */
  days: number
  /** The free once-a-week d20 reroll (see the KEEPSAKE_REROLL action). */
  perk?: 'reroll'
}

export interface StyleDef {
  /** Also the CSS value of data-paper / data-dice / data-edge. */
  id: string
  campaignId: string
  category: StyleCategory
  name: string
  /** Days played in the run needed to unlock it (its milestone). */
  days: number
  /** Shown while locked; never says anything about the story. */
  hint: string
}

export interface RewardTheme {
  keepsakes: Keepsake[]
  styles: StyleDef[]
}

/** The categories looks unlock in, in milestone order (1st, 2nd, 3rd). */
const STYLE_ORDER = ['edge', 'paper', 'dice'] as const

const EMPTY: RewardTheme = { keepsakes: [], styles: [] }

/** Turn a campaign's reward data into its keepsakes and looks (ids are stable: saves store them). */
export function buildRewardTheme(cid: string, r: CampaignRewards): RewardTheme {
  const m = r.milestones
  return {
    keepsakes: r.keepsakes.map(({ name, text }, i) => ({
      id: `${cid}-k${m[i]}`,
      name,
      text,
      days: m[i]!,
      ...(i === 1 ? { perk: 'reroll' as const } : {}),
    })),
    styles: STYLE_ORDER.map((category, i) => ({
      id: `${cid}-${category}`,
      campaignId: cid,
      category,
      name: r.styles[category].name,
      days: m[i]!,
      hint: `Play ${m[i]} days in this campaign.`,
    })),
  }
}

const built = new WeakMap<CampaignEntry, RewardTheme>()

function entryOf(campaignId: string): CampaignEntry | undefined {
  return listCatalog().find((e) => e.id === campaignId)
}

export function rewardTheme(campaignId: string): RewardTheme {
  const e = entryOf(campaignId)
  if (!e?.rewards) return EMPTY
  let t = built.get(e)
  if (!t) built.set(e, (t = buildRewardTheme(e.id, e.rewards)))
  return t
}

/** Every catalogued campaign's rewards, keyed by campaign id (campaigns without rewards are left out). */
export function allRewardThemes(): Record<string, RewardTheme> {
  return Object.fromEntries(listCatalog().filter((e) => e.rewards).map((e) => [e.id, rewardTheme(e.id)]))
}

/** The data behind a look (its tint, for campaigns without hand-written CSS). */
export function styleLook(styleId: string): StyleLook | undefined {
  for (const e of listCatalog()) {
    if (!e.rewards) continue
    for (const c of STYLE_ORDER) if (styleId === `${e.id}-${c}`) return e.rewards.styles[c]
  }
  return undefined
}

export function keepsakesEarned(campaignId: string, days: number): Keepsake[] {
  return rewardTheme(campaignId).keepsakes.filter((k) => days >= k.days)
}

export function stylesUnlocked(campaignId: string, days: number): StyleDef[] {
  return rewardTheme(campaignId).styles.filter((s) => days >= s.days)
}

/** Does a run with this many days played own the free-reroll keepsake? */
export function hasRerollKeepsake(campaignId: string, days: number): boolean {
  return keepsakesEarned(campaignId, days).some((k) => k.perk === 'reroll')
}

/** The day a milestone was reached: the date of the run's n-th distinct day played. */
export function earnedOn(sortedDays: string[], needed: number): string | null {
  return sortedDays[needed - 1] ?? null
}

/**
 * Looks earned by desk-wide achievements rather than a campaign's days. They
 * dress every campaign like any other earned look (see Progress.looks).
 */
export interface DeskStyle extends StyleDef {
  /** The achievement that earns it. */
  achievement: string
  /** A colour for a look that has no hand-written CSS. */
  tint?: string
}

export const DESK_STYLES: DeskStyle[] = [
  { id: 'desk-worn-map', campaignId: '', category: 'paper', name: 'Worn-map paper', days: 0, hint: 'Start a new run of a campaign you have already finished.', achievement: 'full-circle' },
  { id: 'desk-brass-pin', campaignId: '', category: 'dice', name: 'Brass-pin dice', days: 0, hint: 'Finish the tutorial, A Week at the Desk.', achievement: 'practice-week' },
  // Earned by avatar Rank: `achievement` is the rank unlock id (see engine/rank.ts).
  { id: 'rank-vellum', campaignId: '', category: 'paper', name: 'Ranked vellum paper', days: 0, hint: 'Reach rank 15.', achievement: 'rank-vellum', tint: '#efe6cf' },
]

export function deskStylesFor(achievementIds: string[]): DeskStyle[] {
  return DESK_STYLES.filter((s) => achievementIds.includes(s.achievement))
}
