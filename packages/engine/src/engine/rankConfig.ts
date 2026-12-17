// Every tuning number for avatar Rank (XP, seals, gold seals, the curve) in one
// place. Rank, XP and multipliers are computed from completed pages and seal
// dates, never stored, so changing a number here needs no save migration; the
// stored high-water mark (RankRecord.high) means a retune never takes away an
// unlocked keepsake. Run `npm run rank:days` to see days-to-rank after a change.

export const RANK_CONFIG = {
  /** XP for every completed page, on the day or caught up. */
  baseXp: 10,
  /** Multiplier gained per distinct sealed day in the window (1 + step × days). */
  multiplierStep: 0.05,
  /** The window, in days, including today (paused days are skipped, not counted). */
  windowDays: 7,
  /** A page finished this many minutes after midnight still counts for the day before. */
  graceMinutes: 60,
  /** Cumulative XP to reach rank n: round(coefficient × n^exponent). */
  curveCoefficient: 30,
  curveExponent: 1.8,
  /** Gold seal: XP per campaign sealed that day… */
  goldXpPerCampaign: 5,
  /** …counting at most this many campaigns. */
  goldCampaignCap: 6,
  /** Gold seals need at least this many active campaigns. */
  goldMinCampaigns: 2,
  /** Longest single holiday pause, in days. */
  maxPauseDays: 14,
  /** Back-levelled pages (finished before Rank existed) earn base XP at this flat multiplier. */
  historicalMultiplier: 1.15,
  /** OPEN (owner, 2026-12-17: off): full XP for the first `fullPages` pages a day, then `reducedShare`. */
  diminishing: { enabled: false, fullPages: 2, reducedShare: 0.5 },
  /** Stickers on one share card. Not gated by rank. */
  stickerCap: 8,
} as const

export type RankConfig = {
  [K in keyof typeof RANK_CONFIG]: (typeof RANK_CONFIG)[K] extends boolean ? boolean : (typeof RANK_CONFIG)[K] extends number ? number : (typeof RANK_CONFIG)[K] extends object ? { [J in keyof (typeof RANK_CONFIG)[K]]: (typeof RANK_CONFIG)[K][J] extends boolean ? boolean : number } : (typeof RANK_CONFIG)[K]
}
