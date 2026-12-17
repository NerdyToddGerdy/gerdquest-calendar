// Player tokens: a round avatar and a border, shown top right of the desk.
// Both are earned by play only (nothing here can be bought; see docs/PRINCIPLES.md).
//   - A hero's token is earned by playing that hero (any run, any campaign).
//   - Each campaign unlocks themed borders, and a special emblem token, at its
//     length-of-play milestones (days played in a run of that campaign).
//   - A rare gilded border comes with finishing any campaign.
// Entries share the cosmetics registry shape (id, campaignId, category, days,
// name, hint); a new category means adding entries and a renderer.
//
// A campaign's rims and emblem are data on its catalog entry (`rewards.rims`,
// `rewards.emblem`), so a campaign that arrives as data brings its own.
import { listCatalog } from './campaign'
import { RANK_UNLOCKS } from './rank'
import type { EmblemArt, RimLook } from './types'

export type TokenCategory = 'avatar' | 'border'

export interface TokenCosmetic {
  id: string
  /** The campaign whose days unlock it (null: not tied to a campaign). */
  campaignId: string | null
  category: TokenCategory
  /** Days played in a run of that campaign needed to unlock it. */
  days: number | null
  name: string
  /** Shown while locked; never about the story. */
  hint: string
  /** The desk-wide achievement that earns it (instead of days in a campaign). */
  achievement?: string
  /** The avatar Rank that earns it (see engine/rank.ts). */
  rank?: number
}

export const DEFAULT_AVATAR = 'default'
export const DEFAULT_BORDER = 'plain'
export const GILDED_BORDER = 'gilded'
/** The achievement that earns the gilded border. */
export const GILDED_ACHIEVEMENT = 'completionist'

/** Hero tokens use the hero's own id as their id. */
export const emblemId = (campaignId: string) => `${campaignId}-emblem`

/** A campaign's two rim ids (1st and 3rd milestones). */
export const borderIds = (campaignId: string): [string, string] => [`${campaignId}-border1`, `${campaignId}-border2`]

export const SILVER_BORDER = 'travelled-silver'
export const STAR_BORDER = 'travelled-star'
export const COMPASS_TOKEN = 'wanderer-token'
export const HAND_TOKEN = 'many-hands-token'

/** Rims not tied to a campaign: the default and the gilded one for finishing any campaign. */
const SHARED_RIMS: Record<string, RimLook> = {
  [DEFAULT_BORDER]: { name: 'Plain rim', outer: 'var(--muted)', inner: 'var(--line)' },
  [GILDED_BORDER]: { name: 'Gilded rim', outer: '#fff0a6', inner: '#c6911f', motif: 'stars' },
  [SILVER_BORDER]: { name: 'Silver rim', outer: '#f2f4f7', inner: '#8c97a3' },
  [STAR_BORDER]: { name: 'Star rim', outer: '#dfe8ff', inner: '#4a5fa8', motif: 'stars' },
  'rank-ribbon-rim': { name: 'Ribbon rim', outer: '#f4d6d0', inner: '#a8463a' },
  'rank-keeper-rim': { name: "Keeper's rim", outer: '#fff6d8', inner: '#6b4a12', motif: 'stars' },
}

/** Drawings for the desk-wide tokens (not tied to a campaign). */
export const DESK_TOKEN_ART: Record<string, EmblemArt> = { [COMPASS_TOKEN]: 'compass', [HAND_TOKEN]: 'open-hand', 'rank-lantern-token': 'lantern' }

/**
 * Milestone rewards, from each catalogued campaign's `rewards` data: the 1st
 * and 3rd milestones give a rim, the last an emblem token.
 */
export function tokenRewards(): TokenCosmetic[] {
  return listCatalog().flatMap((e) => {
    if (!e.rewards) return []
    const days = e.rewards.milestones
    const [b1, b2] = borderIds(e.id)
    const hint = (n: number) => `Play ${n} days in ${e.title}.`
    return [
      { id: b1, campaignId: e.id, category: 'border' as const, days: days[0]!, name: e.rewards.rims[0].name, hint: hint(days[0]!) },
      { id: b2, campaignId: e.id, category: 'border' as const, days: days[2]!, name: e.rewards.rims[1].name, hint: hint(days[2]!) },
      { id: emblemId(e.id), campaignId: e.id, category: 'avatar' as const, days: days[4]!, name: e.rewards.emblem.name, hint: hint(days[4]!) },
    ]
  })
}

export const RARE_REWARDS: TokenCosmetic[] = [
  { id: GILDED_BORDER, campaignId: null, category: 'border', days: null, name: 'Gilded rim', hint: 'Finish any campaign.', achievement: GILDED_ACHIEVEMENT },
]

/** Desk-wide unlocks from the "across campaigns" achievements (see engine/achievements.ts). */
export const DESK_REWARDS: TokenCosmetic[] = [
  { id: COMPASS_TOKEN, campaignId: null, category: 'avatar', days: null, name: 'Compass token', hint: 'Start runs in three different campaigns.', achievement: 'wanderer' },
  { id: HAND_TOKEN, campaignId: null, category: 'avatar', days: null, name: 'Open-hand token', hint: 'Play as ten different heroes.', achievement: 'many-hands' },
  { id: SILVER_BORDER, campaignId: null, category: 'border', days: null, name: 'Silver rim', hint: 'Finish two different campaigns.', achievement: 'well-travelled' },
  { id: STAR_BORDER, campaignId: null, category: 'border', days: null, name: 'Star rim', hint: 'Finish four different campaigns.', achievement: 'far-travelled' },
]

export const DEFAULT_COSMETICS: TokenCosmetic[] = [
  { id: DEFAULT_AVATAR, campaignId: null, category: 'avatar', days: null, name: 'Plain token', hint: '' },
  { id: DEFAULT_BORDER, campaignId: null, category: 'border', days: null, name: 'Plain rim', hint: '' },
]

/** Rims and tokens earned by avatar Rank (generic, not tied to a campaign). */
export function rankRewards(): TokenCosmetic[] {
  return RANK_UNLOCKS.filter((u) => u.kind === 'border' || u.kind === 'token').map((u) => ({
    id: u.id,
    campaignId: null,
    category: u.kind === 'token' ? ('avatar' as const) : ('border' as const),
    days: null,
    name: u.name,
    hint: `Reach rank ${u.rank}.`,
    rank: u.rank,
  }))
}

/** Every cosmetic that is not a hero token. */
export function cosmetics(): TokenCosmetic[] {
  return [...DEFAULT_COSMETICS, ...tokenRewards(), ...RARE_REWARDS, ...DESK_REWARDS, ...rankRewards()]
}

export function cosmeticDef(id: string): TokenCosmetic | undefined {
  return cosmetics().find((c) => c.id === id)
}

/** How a rim is drawn: its colours and motif (from the campaign's data), or undefined for an unknown id. */
export function rimLook(id: string): RimLook | undefined {
  if (SHARED_RIMS[id]) return SHARED_RIMS[id]
  // Rare rims every 5 ranks past 25: one look, named for the rank.
  const m = /^rank-(\d+)-rim$/.exec(id)
  if (m) return { name: `Rank ${m[1]} rim`, outer: '#fdf3c4', inner: '#7a5a14', motif: 'stars' }
  for (const e of listCatalog()) {
    const i = borderIds(e.id).indexOf(id)
    if (i >= 0 && e.rewards) return e.rewards.rims[i]
  }
  return undefined
}

/** Which emblem drawing a campaign's emblem token uses (the leaf when it doesn't say). */
export function emblemArt(campaignId: string): EmblemArt {
  return listCatalog().find((e) => e.id === campaignId)?.rewards?.emblem.art ?? 'leaf'
}

/** The tokens and borders that earning these achievements gives. */
export function achievementUnlocks(achievementIds: string[]): TokenCosmetic[] {
  return [...RARE_REWARDS, ...DESK_REWARDS].filter((c) => c.achievement && achievementIds.includes(c.achievement))
}

/** Ids of the borders and emblems a run with this many days played has earned. */
export function tokenUnlocksFor(campaignId: string, days: number): string[] {
  return tokenRewards().filter((c) => c.campaignId === campaignId && c.days !== null && days >= c.days).map((c) => c.id)
}
