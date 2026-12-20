// Avatar Rank: XP for the player's token, earned by completing pages in any
// campaign, with wax seals for pages finished on their own date. Avatar-only:
// heroes' levels, stats, health, currencies and abilities are never touched.
//
// Stored facts only (RankRecord): each completed page with its completion time
// (server time once the backend supplies it) and the day that counted as, gold
// days, pauses, settings, and a high-water mark of what has been unlocked.
// XP, multipliers and rank are always computed from those facts with the
// numbers in rankConfig.ts, so retuning needs no migration and the high-water
// mark means a retune never takes an unlock away.
//
// Catch-up stays forgiving: every page earns XP whenever it's played. Playing
// on the day only adds extras (a seal, a higher multiplier, gold seals).
// Nothing here reads the clock: times and days come in as arguments.
import { addDays, weekStart, type ISODate } from './calendar'
import { RANK_CONFIG, type RankConfig } from './rankConfig'

export type { RankConfig }

/** One completed page of one run. */
export interface Completion {
  /** The run (save slot) id. */
  slot: string
  campaignId: string
  /** Page index in the run. */
  page: number
  /** The page's first and last dates (weekend pages span two). */
  date: ISODate
  end: ISODate
  /** When it was completed (ms since epoch, server time); null for pages back-levelled from before Rank. */
  at: number | null
  /** The day the completion counted as (local date after the grace period); null when back-levelled. */
  day: ISODate | null
}

/** Account-wide holiday pause, both dates inclusive. */
export interface Pause {
  from: ISODate
  until: ISODate
}

export interface SlotPause extends Pause {
  slot: string
}

/** A day every active campaign (two or more) was sealed. */
export interface GoldDay {
  day: ISODate
  /** Campaigns sealed that day (uncapped; the cap applies to XP). */
  campaigns: number
  /** When the last of them was sealed. */
  at: number
}

export interface Sticker {
  id: string
  /** Position as a share of the card (0–1). */
  x: number
  y: number
  /** Degrees. */
  rotation: number
  scale: number
}

export interface CardState {
  /** An unlocked look's id, or null for the plain card. */
  background: string | null
  stickers: Sticker[]
  caption: string
}

export interface RankRecord {
  version: 1
  completions: Completion[]
  golds: GoldDay[]
  pauses: Pause[]
  slotPauses: SlotPause[]
  /** The chosen gold seal design (restyles every gold day). */
  goldSealDesign: string
  /** The chosen token frame (null: none). */
  frame: string | null
  /** Never goes down: the highest rank reached and every unlock id granted. */
  high: { rank: number; unlocks: string[] }
  /** Back-levelled at launch: the welcome screen is owed until `welcomed`. */
  migrated: boolean
  welcomed: boolean
  card: CardState
}

/** What a run looks like to Rank: its pages completed so far and the span it covers. */
export interface RunPages {
  slot: string
  campaignId: string
  /** First and last date of the run's pages. */
  first: ISODate
  last: ISODate
  finished: boolean
  /** Completed pages with their dates. */
  done: { page: number; date: ISODate; end: ISODate }[]
}

const cfg = (c?: Partial<RankConfig>): RankConfig => ({ ...RANK_CONFIG, ...c }) as RankConfig

export const DEFAULT_SEAL_DESIGN = 'classic'

export function emptyRank(): RankRecord {
  return {
    version: 1,
    completions: [],
    golds: [],
    pauses: [],
    slotPauses: [],
    goldSealDesign: DEFAULT_SEAL_DESIGN,
    frame: null,
    high: { rank: 1, unlocks: [] },
    migrated: false,
    welcomed: true,
    card: { background: null, stickers: [], caption: '' },
  }
}

// ---------------------------------------------------------------------------
// Days and seals

/**
 * The day a completion at `at` counts as: its local date, except that the
 * first `graceMinutes` after midnight still belong to the day before.
 * `localDay` turns a time into the player's local date (passed in: no clock here).
 */
export function effectiveDay(at: number, localDay: (ms: number) => ISODate, c?: Partial<RankConfig>): ISODate {
  return localDay(at - cfg(c).graceMinutes * 60_000)
}

/**
 * The day a page finished at `at` is stored with. The grace hour only ever
 * helps: just after midnight, yesterday's page still seals (the day before),
 * and so does a page whose own day has just begun (the calendar day).
 */
export function completionDay(at: number, page: { date: ISODate; end: ISODate }, localDay: (ms: number) => ISODate, c?: Partial<RankConfig>): ISODate {
  const now = localDay(at)
  return now >= page.date && now <= page.end ? now : effectiveDay(at, localDay, c)
}

const key = (x: { slot: string; page: number }) => `${x.slot}#${x.page}`

/** Was this page finished on its own date (within the grace period)? */
export function isSealed(c: Completion): boolean {
  return c.day !== null && c.day >= c.date && c.day <= c.end
}

/** Late pages: completed, but not on their date. They get the bland seal. */
export function isLate(c: Completion): boolean {
  return !isSealed(c)
}

export function isPaused(r: RankRecord, day: ISODate): boolean {
  return r.pauses.some((p) => p.from <= day && day <= p.until)
}

export function isSlotPaused(r: RankRecord, slot: string, day: ISODate): boolean {
  return r.slotPauses.some((p) => p.slot === slot && p.from <= day && day <= p.until)
}

/** The window for `day`: that day plus the days before it, skipping paused ones, `windowDays` in all. */
export function windowFor(r: RankRecord, day: ISODate, c?: Partial<RankConfig>): ISODate[] {
  const n = cfg(c).windowDays
  const out: ISODate[] = [day]
  // Pauses are at most maxPauseDays long, but several may sit back to back: give up after a year.
  for (let d = addDays(day, -1), guard = 0; out.length < n && guard < 366; d = addDays(d, -1), guard++) if (!isPaused(r, d)) out.push(d)
  return out
}

/** Each sealed day and the time of its first seal. */
export function firstSeals(r: RankRecord): Map<ISODate, number> {
  const out = new Map<ISODate, number>()
  for (const x of r.completions) {
    if (!isSealed(x)) continue
    const prev = out.get(x.day!)
    if (prev === undefined || x.at! < prev) out.set(x.day!, x.at!)
  }
  return out
}

/** Distinct days sealed in `day`'s window, counting only seals made by `at` (all seals when omitted). */
export function sealedDaysInWindow(r: RankRecord, day: ISODate, at?: number, c?: Partial<RankConfig>, seals = firstSeals(r)): number {
  return windowFor(r, day, c).filter((d) => {
    const first = seals.get(d)
    return first !== undefined && (at === undefined || first <= at)
  }).length
}

export function multiplierFor(sealedDays: number, c?: Partial<RankConfig>): number {
  const k = cfg(c)
  return 1 + k.multiplierStep * Math.min(sealedDays, k.windowDays)
}

// ---------------------------------------------------------------------------
// XP

export interface PageXp {
  completion: Completion
  multiplier: number
  xp: number
}

/** XP for every completed page, each at the multiplier as of its own completion. */
export function pageXp(r: RankRecord, c?: Partial<RankConfig>): PageXp[] {
  const k = cfg(c)
  // Order within each day, for the (optional) diminishing rule.
  const sameDay = new Map<ISODate, Completion[]>()
  for (const x of r.completions) if (x.day) sameDay.set(x.day, sameDay.get(x.day) ?? []).get(x.day)!.push(x)
  for (const list of sameDay.values()) list.sort((a, b) => a.at! - b.at! || key(a).localeCompare(key(b)))
  const seals = firstSeals(r)
  return r.completions.map((x) => {
    if (x.at === null || x.day === null) {
      const multiplier = k.historicalMultiplier
      return { completion: x, multiplier, xp: Math.round(k.baseXp * multiplier) }
    }
    const multiplier = multiplierFor(sealedDaysInWindow(r, x.day, x.at, c, seals), c)
    const nth = sameDay.get(x.day)!.indexOf(x)
    const base = k.diminishing.enabled && nth >= k.diminishing.fullPages ? k.baseXp * k.diminishing.reducedShare : k.baseXp
    return { completion: x, multiplier, xp: Math.round(base * multiplier) }
  })
}

export function goldXp(g: GoldDay, c?: Partial<RankConfig>): number {
  const k = cfg(c)
  return k.goldXpPerCampaign * Math.min(g.campaigns, k.goldCampaignCap)
}

export function totalXp(r: RankRecord, c?: Partial<RankConfig>): number {
  return pageXp(r, c).reduce((n, p) => n + p.xp, 0) + r.golds.reduce((n, g) => n + goldXp(g, c), 0)
}

// ---------------------------------------------------------------------------
// The curve

/** Cumulative XP to reach rank n (rank 1 at 0). */
export function xpForLevel(n: number, c?: Partial<RankConfig>): number {
  const k = cfg(c)
  return n <= 1 ? 0 : Math.round(k.curveCoefficient * n ** k.curveExponent)
}

export function levelFromXp(totalXp: number, c?: Partial<RankConfig>): number {
  let n = 1
  while (xpForLevel(n + 1, c) <= totalXp) n++
  return n
}

export interface RankStatus {
  xp: number
  rank: number
  /** XP at the start of this rank and to reach the next. */
  floor: number
  next: number
  /** 0–1 of the way to the next rank. */
  progress: number
}

export function rankStatus(r: RankRecord, c?: Partial<RankConfig>): RankStatus {
  const xp = totalXp(r, c)
  // The high-water mark: a retune never shows a lower rank than was reached.
  const rank = Math.max(levelFromXp(xp, c), r.high.rank)
  const floor = xpForLevel(rank, c)
  const next = xpForLevel(rank + 1, c)
  return { xp, rank, floor, next, progress: Math.max(0, Math.min(1, (xp - floor) / (next - floor))) }
}

// ---------------------------------------------------------------------------
// Recording completions

export interface Recorded {
  record: RankRecord
  /** Pages newly recorded now (not back-levelled), with their XP. */
  pages: PageXp[]
  /** A gold day earned by these completions. */
  gold: GoldDay | null
  /** Ranks gained (empty when none). */
  ranksGained: number[]
}

/**
 * Note every completed page not yet recorded. The first time (no record yet),
 * everything already completed is back-levelled: base XP at the historical
 * multiplier, no seals. After that, new pages are stamped at `now` (server
 * time) and counted as the day `localDay` gives after the grace period.
 * Returns the same record when nothing is new.
 */
export function recordCompletions(prev: RankRecord | undefined, runs: RunPages[], now: number, localDay: (ms: number) => ISODate, c?: Partial<RankConfig>): Recorded {
  const migrating = prev === undefined
  const r = prev ?? emptyRank()
  const known = new Set(r.completions.map(key))
  const day = effectiveDay(now, localDay, c)
  const fresh: Completion[] = []
  for (const run of runs) {
    for (const p of run.done) {
      if (known.has(key({ slot: run.slot, page: p.page }))) continue
      fresh.push({ slot: run.slot, campaignId: run.campaignId, page: p.page, date: p.date, end: p.end, at: migrating ? null : now, day: migrating ? null : completionDay(now, p, localDay, c) })
    }
  }
  if (!fresh.length && !migrating) return { record: r, pages: [], gold: null, ranksGained: [] }
  let record: RankRecord = { ...r, completions: [...r.completions, ...fresh] }
  if (migrating) record = { ...record, migrated: fresh.length > 0, welcomed: fresh.length === 0 }
  // Just after midnight a page can count for either day (completionDay): check both for gold.
  const gold = migrating ? null : goldCheck(record, runs, day, now, c) ?? (localDay(now) !== day ? goldCheck(record, runs, localDay(now), now, c) : null)
  if (gold) record = { ...record, golds: [...record.golds.filter((g) => g.day !== gold.day), gold] }
  const before = r.high.rank
  const after = levelFromXp(totalXp(record, c), c)
  const ranksGained: number[] = []
  for (let n = before + 1; n <= after; n++) ranksGained.push(n)
  if (after > before || migrating) record = { ...record, high: { rank: Math.max(before, after), unlocks: unlocksThrough(record.high.unlocks, Math.max(before, after)) } }
  const freshKeys = new Set(fresh.map(key))
  const pages = migrating ? [] : pageXp(record, c).filter((p) => freshKeys.has(key(p.completion)))
  return { record, pages, gold, ranksGained: migrating ? [] : ranksGained }
}

/** Runs counted for gold on `day`: started, not over, not paused (a run finished that day still counts). */
export function activeOn(r: RankRecord, runs: RunPages[], day: ISODate): RunPages[] {
  return runs.filter((run) => {
    if (run.first > day || run.last < day || isSlotPaused(r, run.slot, day)) return false
    return !run.finished || r.completions.some((x) => x.slot === run.slot && x.day === day)
  })
}

/**
 * A gold day not yet paid: two or more active campaigns, all sealed on `day`.
 * A gold day already recorded pays again only if more campaigns are sealed
 * (one more started and sealed later that day): the difference is returned.
 */
export function goldCheck(r: RankRecord, runs: RunPages[], day: ISODate, now: number, c?: Partial<RankConfig>): GoldDay | null {
  const active = activeOn(r, runs, day)
  if (active.length < cfg(c).goldMinCampaigns) return null
  const sealed = (slot: string) => r.completions.some((x) => x.slot === slot && x.day === day && isSealed(x))
  if (!active.every((run) => sealed(run.slot))) return null
  const had = r.golds.find((g) => g.day === day)
  if (had && had.campaigns >= active.length) return null
  return { day, campaigns: active.length, at: now }
}

// ---------------------------------------------------------------------------
// Pauses

export type PauseResult = { ok: true; record: RankRecord } | { ok: false; reason: string }

/**
 * Pause until `until` (inclusive). Starts at the next midnight, never today or
 * before, and lasts at most maxPauseDays. Replaces a pause not yet started.
 */
export function pauseUntil(r: RankRecord, today: ISODate, until: ISODate, c?: Partial<RankConfig>): PauseResult {
  const from = addDays(today, 1)
  const span = checkSpan(from, until, c)
  if (span) return { ok: false, reason: span }
  if (r.pauses.some((p) => p.from <= today && today <= p.until)) return { ok: false, reason: 'A pause is already running.' }
  const pauses = [...r.pauses.filter((p) => p.from <= today), { from, until }]
  return { ok: true, record: { ...r, pauses } }
}

/** End a running or planned pause: today stays paused (never retroactive), tomorrow is not. */
export function endPause(r: RankRecord, today: ISODate): RankRecord {
  const pauses = r.pauses.flatMap((p) => (p.from > today ? [] : p.until > today ? [{ ...p, until: today }] : [p]))
  return { ...r, pauses }
}

export function pauseSlotUntil(r: RankRecord, slot: string, today: ISODate, until: ISODate, c?: Partial<RankConfig>): PauseResult {
  const from = addDays(today, 1)
  const span = checkSpan(from, until, c)
  if (span) return { ok: false, reason: span }
  if (isSlotPaused(r, slot, today)) return { ok: false, reason: 'This campaign is already paused.' }
  const slotPauses = [...r.slotPauses.filter((p) => p.slot !== slot || p.from <= today), { slot, from, until }]
  return { ok: true, record: { ...r, slotPauses } }
}

export function endSlotPause(r: RankRecord, slot: string, today: ISODate): RankRecord {
  const slotPauses = r.slotPauses.flatMap((p) => (p.slot !== slot ? [p] : p.from > today ? [] : p.until > today ? [{ ...p, until: today }] : [p]))
  return { ...r, slotPauses }
}

function checkSpan(from: ISODate, until: ISODate, c?: Partial<RankConfig>): string | null {
  if (until < from) return 'Pick a day after today.'
  const last = addDays(from, cfg(c).maxPauseDays - 1)
  if (until > last) return `A pause lasts at most ${cfg(c).maxPauseDays} days.`
  return null
}

/** The running or planned pause that covers `today` or later, if any. */
export function currentPause(r: RankRecord, today: ISODate): Pause | null {
  return r.pauses.find((p) => p.until >= today) ?? null
}

// ---------------------------------------------------------------------------
// Unlocks

export type UnlockKind = 'title' | 'sealDesign' | 'border' | 'frame' | 'token' | 'look' | 'sticker'

export interface RankUnlock {
  id: string
  rank: number
  kind: UnlockKind
  name: string
}

/** Generic milestone rewards (seals, frames, tokens); campaign-themed things come from the campaigns. */
export const RANK_UNLOCKS: RankUnlock[] = [
  { id: 'title-newcomer', rank: 1, kind: 'title', name: 'Newcomer' },
  { id: 'seal-laurel', rank: 2, kind: 'sealDesign', name: 'Laurel seal' },
  { id: 'rank-ribbon-rim', rank: 3, kind: 'border', name: 'Ribbon rim' },
  { id: 'title-page-turner', rank: 3, kind: 'title', name: 'Page-turner' },
  { id: 'sticker-wax-drip', rank: 4, kind: 'sticker', name: 'Wax drip sticker' },
  { id: 'frame-bronze', rank: 5, kind: 'frame', name: 'Bronze frame' },
  { id: 'title-lamplighter', rank: 5, kind: 'title', name: 'Lamplighter' },
  { id: 'sticker-inkpot', rank: 6, kind: 'sticker', name: 'Inkpot sticker' },
  { id: 'rank-lantern-token', rank: 7, kind: 'token', name: 'Lantern token' },
  { id: 'title-pathfinder', rank: 7, kind: 'title', name: 'Pathfinder' },
  { id: 'sticker-quill', rank: 8, kind: 'sticker', name: 'Quill sticker' },
  { id: 'sticker-crescent', rank: 9, kind: 'sticker', name: 'Crescent sticker' },
  { id: 'frame-silver', rank: 10, kind: 'frame', name: 'Silver frame' },
  { id: 'seal-crown', rank: 10, kind: 'sealDesign', name: 'Crown seal' },
  { id: 'title-waymaker', rank: 10, kind: 'title', name: 'Waymaker' },
  { id: 'sticker-compass-rose', rank: 11, kind: 'sticker', name: 'Compass rose sticker' },
  { id: 'title-seasoned', rank: 12, kind: 'title', name: 'Seasoned' },
  { id: 'sticker-key', rank: 13, kind: 'sticker', name: 'Old key sticker' },
  { id: 'sticker-hourglass', rank: 14, kind: 'sticker', name: 'Hourglass sticker' },
  { id: 'rank-vellum', rank: 15, kind: 'look', name: 'Ranked vellum paper' },
  { id: 'title-chronicler', rank: 15, kind: 'title', name: 'Chronicler' },
  { id: 'sticker-lighthouse', rank: 16, kind: 'sticker', name: 'Lighthouse sticker' },
  { id: 'sticker-candle', rank: 17, kind: 'sticker', name: 'Candle sticker' },
  { id: 'title-steadfast', rank: 18, kind: 'title', name: 'Steadfast' },
  { id: 'sticker-comet', rank: 19, kind: 'sticker', name: 'Comet sticker' },
  { id: 'frame-gold', rank: 20, kind: 'frame', name: 'Gold frame' },
  { id: 'title-loremaster', rank: 20, kind: 'title', name: 'Loremaster' },
  { id: 'sticker-owl', rank: 21, kind: 'sticker', name: 'Owl sticker' },
  { id: 'sticker-sundial', rank: 22, kind: 'sticker', name: 'Sundial sticker' },
  { id: 'sticker-ship', rank: 23, kind: 'sticker', name: 'Ship sticker' },
  { id: 'sticker-scroll', rank: 24, kind: 'sticker', name: 'Scroll sticker' },
  { id: 'seal-starfall', rank: 25, kind: 'sealDesign', name: 'Starfall seal' },
  { id: 'rank-keeper-rim', rank: 25, kind: 'border', name: "Keeper's rim" },
  { id: 'title-keeper', rank: 25, kind: 'title', name: 'Keeper of Days' },
]

/** Past the authored list: every 5th rank brings a rare rim; the ranks between still raise the badge. */
export function unlocksAt(rank: number): RankUnlock[] {
  const listed = RANK_UNLOCKS.filter((u) => u.rank === rank)
  if (listed.length || rank <= 25) return listed
  if (rank % 5 === 0) return [{ id: `rank-${rank}-rim`, rank, kind: 'border', name: `Rank ${rank} rim` }]
  return [{ id: `rank-${rank}-badge`, rank, kind: 'title', name: `Rank ${rank}` }]
}

function unlocksThrough(had: string[], rank: number): string[] {
  const ids = new Set(had)
  for (let n = 1; n <= rank; n++) for (const u of unlocksAt(n)) ids.add(u.id)
  return [...ids].sort()
}

/** The title for a rank: the latest title unlocked at or below it. */
export function titleFor(rank: number): string {
  let t = 'Newcomer'
  for (const u of RANK_UNLOCKS) if (u.kind === 'title' && u.rank <= rank) t = u.name
  return t
}

/** The next unlock above `rank` that isn't only a badge number. */
export function nextUnlock(rank: number): RankUnlock | null {
  for (let n = rank + 1; n <= rank + 50; n++) {
    const u = unlocksAt(n).find((x) => !x.id.endsWith('-badge'))
    if (u) return u
  }
  return null
}

export function hasUnlock(r: RankRecord, id: string): boolean {
  return r.high.unlocks.includes(id)
}

/** Seal designs on offer and the rank that unlocks each ("classic" is everyone's). */
export function sealDesigns(): { id: string; name: string; rank: number }[] {
  return [{ id: DEFAULT_SEAL_DESIGN, name: 'Classic seal', rank: 1 }, ...RANK_UNLOCKS.filter((u) => u.kind === 'sealDesign').map((u) => ({ id: u.id, name: u.name, rank: u.rank }))]
}

// ---------------------------------------------------------------------------
// Stickers (rank stickers, plus ones earned by play)

export const FINAL_PAGE_STICKER = 'sticker-final-page'
export const GOLD_WEEK_STICKER = 'sticker-gold-week'
export const FULL_WEEK_STICKER = 'sticker-full-week'
export const finishSticker = (campaignId: string) => `sticker-finish-${campaignId}`
/** Gold days in one week (Mon–Sun) that earn the Gold Seal Week sticker. */
export const GOLD_WEEK_DAYS = 3

/** Every sticker-only reward earned (rank stickers come from the high-water mark). */
export function stickersEarned(r: RankRecord, finishedCampaigns: string[]): string[] {
  const out = new Set(r.high.unlocks.filter((id) => id.startsWith('sticker-')))
  if (finishedCampaigns.length) out.add(FINAL_PAGE_STICKER)
  for (const id of finishedCampaigns) out.add(finishSticker(id))
  const goldWeeks = new Map<ISODate, number>()
  for (const g of r.golds) goldWeeks.set(weekStart(g.day), (goldWeeks.get(weekStart(g.day)) ?? 0) + 1)
  if ([...goldWeeks.values()].some((n) => n >= GOLD_WEEK_DAYS)) out.add(GOLD_WEEK_STICKER)
  const sealedWeeks = new Map<ISODate, Set<ISODate>>()
  for (const x of r.completions) if (isSealed(x)) sealedWeeks.set(weekStart(x.day!), (sealedWeeks.get(weekStart(x.day!)) ?? new Set()).add(x.day!))
  if ([...sealedWeeks.values()].some((s) => s.size >= 7)) out.add(FULL_WEEK_STICKER)
  return [...out].sort()
}

// ---------------------------------------------------------------------------
// Read-outs for the calendar, the day page and the share card

export type DaySeal = { kind: 'gold'; design: string; campaigns: number } | { kind: 'sealed'; campaigns: string[] } | { kind: 'late' } | null

/**
 * What the calendar shows on `day`: a gold seal, the campaigns sealed that day
 * (their tab colours), or the bland seal for late pages whose date it is.
 */
export function daySeal(r: RankRecord, day: ISODate): DaySeal {
  const gold = r.golds.find((g) => g.day === day)
  if (gold) return { kind: 'gold', design: r.goldSealDesign, campaigns: gold.campaigns }
  const sealed = [...new Set(r.completions.filter((x) => isSealed(x) && x.day === day).map((x) => x.campaignId))]
  if (sealed.length) return { kind: 'sealed', campaigns: sealed }
  // Late pages show faintly on their own date (back-levelled ones included, never scolded).
  if (r.completions.some((x) => x.date <= day && day <= x.end && !isSealed(x))) return { kind: 'late' }
  return null
}

/** How a run's page was completed: sealed on the day, late, or not recorded. */
export function pageSeal(r: RankRecord, slot: string, page: number): 'sealed' | 'late' | null {
  const x = r.completions.find((c) => c.slot === slot && c.page === page)
  return x ? (isSealed(x) ? 'sealed' : 'late') : null
}

/** The most sealed days in any window (the "best 7-day run" on the share card). */
export function bestWindow(r: RankRecord, c?: Partial<RankConfig>): number {
  const seals = firstSeals(r)
  return [...seals.keys()].reduce((best, d) => Math.max(best, sealedDaysInWindow(r, d, undefined, c, seals)), 0)
}

/** Gentle nudge for the day page: today's window count, and whether today is sealed yet. */
export function windowNudge(r: RankRecord, today: ISODate, c?: Partial<RankConfig>): { sealed: number; of: number; todaySealed: boolean } {
  const todaySealed = r.completions.some((x) => isSealed(x) && x.day === today)
  return { sealed: sealedDaysInWindow(r, today, undefined, c), of: cfg(c).windowDays, todaySealed }
}

/** Highlight the Share button: a gold week, or a campaign finished in the last few days. */
export function shareHighlight(r: RankRecord, today: ISODate, finishedRecently: boolean): boolean {
  if (finishedRecently) return true
  return r.golds.filter((g) => weekStart(g.day) === weekStart(today)).length >= GOLD_WEEK_DAYS
}

// ---------------------------------------------------------------------------
// Storage and sync

const ISO = /^\d{4}-\d{2}-\d{2}$/
const isDate = (v: unknown): v is ISODate => typeof v === 'string' && ISO.test(v)
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d)

/** Keep only well-formed fields (storage and imports are untrusted). Undefined in, undefined out. */
export function sanitizeRank(raw: unknown): RankRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [])
  const e = emptyRank()
  const completions: Completion[] = arr(r.completions).flatMap((x) => {
    if (!isId(x.slot) || !isId(x.campaignId) || !Number.isInteger(x.page) || !isDate(x.date) || !isDate(x.end)) return []
    const at = typeof x.at === 'number' && Number.isFinite(x.at) ? x.at : null
    const day = at !== null && isDate(x.day) ? x.day : null
    return [{ slot: x.slot, campaignId: x.campaignId, page: x.page as number, date: x.date, end: x.end, at, day }]
  })
  const pause = (x: Record<string, unknown>): Pause | null => (isDate(x.from) && isDate(x.until) && x.from <= x.until ? { from: x.from, until: x.until } : null)
  const card = (r.card && typeof r.card === 'object' ? r.card : {}) as Record<string, unknown>
  const high = (r.high && typeof r.high === 'object' ? r.high : {}) as Record<string, unknown>
  return {
    version: 1,
    completions: dedupeCompletions(completions),
    golds: arr(r.golds).flatMap((g) => (isDate(g.day) && Number.isInteger(g.campaigns) && typeof g.at === 'number' ? [{ day: g.day, campaigns: g.campaigns as number, at: g.at }] : [])),
    pauses: arr(r.pauses).flatMap((p) => pause(p) ?? []),
    slotPauses: arr(r.slotPauses).flatMap((p) => (isId(p.slot) && pause(p) ? [{ slot: p.slot, ...pause(p)! }] : [])),
    goldSealDesign: isId(r.goldSealDesign) ? r.goldSealDesign : e.goldSealDesign,
    frame: isId(r.frame) ? r.frame : null,
    high: { rank: Math.floor(num(high.rank, 1, 999, 1)), unlocks: Array.isArray(high.unlocks) ? [...new Set(high.unlocks.filter(isId))].sort() : [] },
    migrated: r.migrated === true,
    welcomed: r.welcomed !== false,
    card: {
      background: isId(card.background) ? card.background : null,
      caption: typeof card.caption === 'string' ? card.caption.slice(0, 80) : '',
      stickers: arr(card.stickers)
        .flatMap((s) => (isId(s.id) ? [{ id: s.id, x: num(s.x, 0, 1, 0.5), y: num(s.y, 0, 1, 0.5), rotation: num(s.rotation, -180, 180, 0), scale: num(s.scale, 0.3, 3, 1) }] : []))
        .slice(0, RANK_CONFIG.stickerCap),
    },
  }
}

/** One record per page: a real completion beats a back-levelled one, then the earliest wins. */
function dedupeCompletions(list: Completion[]): Completion[] {
  const by = new Map<string, Completion>()
  for (const x of list) {
    const prev = by.get(key(x))
    const better = !prev || (prev.at === null && x.at !== null) || (prev.at !== null && x.at !== null && x.at < prev.at)
    if (better) by.set(key(x), x)
  }
  return [...by.values()].sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || key(a).localeCompare(key(b)))
}

/** Combine two devices' records: completions and pauses unite, unlocks never shrink; this device's settings win. */
export function mergeRank(a: RankRecord | undefined, b: RankRecord | undefined): RankRecord | undefined {
  if (!a || !b) return a ?? b
  const golds = new Map<ISODate, GoldDay>()
  for (const g of [...a.golds, ...b.golds]) {
    const prev = golds.get(g.day)
    if (!prev || g.campaigns > prev.campaigns) golds.set(g.day, g)
  }
  const uniq = <T>(xs: T[]) => [...new Map(xs.map((x) => [JSON.stringify(x), x])).values()]
  return {
    ...a,
    completions: dedupeCompletions([...a.completions, ...b.completions]),
    golds: [...golds.values()].sort((x, y) => x.day.localeCompare(y.day)),
    pauses: uniq([...a.pauses, ...b.pauses]),
    slotPauses: uniq([...a.slotPauses, ...b.slotPauses]),
    high: { rank: Math.max(a.high.rank, b.high.rank), unlocks: [...new Set([...a.high.unlocks, ...b.high.unlocks])].sort() },
    migrated: a.migrated || b.migrated,
    // Seen on either device: don't show the welcome twice.
    welcomed: !(a.migrated || b.migrated) || (a.migrated && a.welcomed) || (b.migrated && b.welcomed),
    card: a.card.stickers.length || a.card.caption || a.card.background ? a.card : b.card,
  }
}

/** Bring the high-water mark up to the current rank. */
export function settleHigh(r: RankRecord, c?: Partial<RankConfig>): RankRecord {
  const rank = Math.max(r.high.rank, levelFromXp(totalXp(r, c), c))
  const unlocks = unlocksThrough(r.high.unlocks, rank)
  if (rank === r.high.rank && unlocks.length === r.high.unlocks.length) return r
  return { ...r, high: { rank, unlocks } }
}

/** The welcome screen for back-levelled players is owed. */
export function welcomeOwed(r: RankRecord | undefined): boolean {
  return !!r && r.migrated && !r.welcomed
}
