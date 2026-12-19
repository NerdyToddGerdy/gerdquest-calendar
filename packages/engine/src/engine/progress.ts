// Desk-wide progress record (one per device): days played across every
// campaign, the last visit, weekly chests, achievements and the legacy marks
// seen. Rewards for length of play are NOT here: they belong to each campaign
// run (see rewards.ts). Everything takes its dates as arguments; nothing reads
// the clock. Days played reward showing up, never unbroken streaks.
import { addDays, daysBetween, weekStart, type ISODate } from './calendar'
import { deskStylesFor, stylesUnlocked } from './rewards'
import { playedDates } from './state'
import { mergeRank, sanitizeRank, type RankRecord } from './rank'
import { DEFAULT_AVATAR, DEFAULT_BORDER, achievementUnlocks, rankRewards, tokenUnlocksFor } from './tokens'
import type { GameState } from './types'

export interface Dated {
  id: string
  date: ISODate
}

export interface ChestRecord {
  /** Monday of the week the chest belongs to. */
  week: ISODate
  campaignId: string
  /** The day it was opened. */
  date: ISODate
}

export interface Progress {
  version: 1
  /** Distinct dates on which a page of any campaign was completed, sorted. */
  days: ISODate[]
  lastVisit: ISODate | null
  /** The date the player came back after a long absence (drives "Well rested"). */
  returnedOn: ISODate | null
  chests: ChestRecord[]
  achievements: Dated[]
  /** Legacy mark ids seen in any run, so "both endings across runs" survives deleting a run. */
  marks: string[]
  /** Ids of every campaign a run was ever started in, so "Wanderer" survives deleting runs. Undefined only in older records. */
  started?: string[]
  /** Ids of every campaign a run of which was ever finished ("Well travelled", "Full circle"). */
  finished?: string[]
  /** Hero tokens earned (by hero id) and when. */
  avatars: Dated[]
  /** Borders and emblem tokens earned and when. */
  borders: Dated[]
  /** The token shown top right: chosen avatar and border (ids). */
  token: { avatar: string; border: string }
  /**
   * Looks earned (page paper, page edge, dice: style ids) and when. A
   * campaign's look is earned for the whole desk once any run of it reaches
   * that look's milestone.
   */
  looks: Dated[]
  /**
   * The look every campaign uses, per category (paper, edge, dice): an earned
   * look's id, or null for each campaign's own. Undefined only in records from
   * before looks were desk-wide; syncProgress then adopts what a run had chosen.
   */
  lookChoice?: Record<string, string | null>
  /**
   * Avatar Rank: completed pages with their times, seals, pauses and settings
   * (see engine/rank.ts). Undefined until first recorded; the first record
   * back-levels what was already played.
   */
  rank?: RankRecord
}

export const AWAY_DAYS = 3
export const CHEST_DAYS = 5

export function emptyProgress(): Progress {
  return { version: 1, days: [], lastVisit: null, returnedOn: null, chests: [], achievements: [], marks: [], started: [], finished: [], avatars: [], borders: [], token: { avatar: DEFAULT_AVATAR, border: DEFAULT_BORDER }, looks: [], lookChoice: {} }
}

const ISO = /^\d{4}-\d{2}-\d{2}$/
const isDate = (v: unknown): v is ISODate => typeof v === 'string' && ISO.test(v)
const uniqSorted = (xs: string[]) => [...new Set(xs)].sort()

/** Keep only well-formed fields (storage and imports are untrusted). */
export function sanitizeProgress(raw: unknown): Progress {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Progress, unknown>>
  const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  const dated = (v: unknown): Dated[] =>
    arr(v).flatMap((x) => {
      const d = x as Partial<Dated> | null
      return d && typeof d.id === 'string' && isDate(d.date) ? [{ id: d.id, date: d.date }] : []
    })
  const ids = (v: unknown) => uniqSorted(arr(v).filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64)).slice(0, 200)
  return {
    version: 1,
    days: uniqSorted(arr(r.days).filter(isDate)),
    lastVisit: isDate(r.lastVisit) ? r.lastVisit : null,
    returnedOn: isDate(r.returnedOn) ? r.returnedOn : null,
    chests: arr(r.chests).flatMap((x) => {
      const c = x as Partial<ChestRecord> | null
      return c && isDate(c.week) && isDate(c.date) && typeof c.campaignId === 'string' ? [{ week: c.week, campaignId: c.campaignId, date: c.date }] : []
    }),
    achievements: dedupeEarliest(dated(r.achievements)),
    marks: uniqSorted(arr(r.marks).filter((m): m is string => typeof m === 'string')),
    started: ids(r.started),
    finished: ids(r.finished),
    avatars: dedupeEarliest(dated(r.avatars)),
    borders: dedupeEarliest(dated(r.borders)),
    token: sanitizeToken(r.token),
    looks: dedupeEarliest(dated(r.looks)),
    ...sanitizeLookChoice(r.lookChoice),
    ...withRank(sanitizeRank(r.rank)),
  }
}

const withRank = (rank: RankRecord | undefined): Pick<Progress, 'rank'> => (rank ? { rank } : {})

function sanitizeLookChoice(raw: unknown): Pick<Progress, 'lookChoice'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, string | null> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k.length > 16) continue
    if (v === null || (typeof v === 'string' && v.length > 0 && v.length <= 64)) out[k] = v
  }
  return { lookChoice: out }
}

function sanitizeToken(raw: unknown): Progress['token'] {
  const t = (raw && typeof raw === 'object' ? raw : {}) as Partial<Progress['token']>
  const id = (v: unknown, fallback: string) => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : fallback)
  return { avatar: id(t.avatar, DEFAULT_AVATAR), border: id(t.border, DEFAULT_BORDER) }
}

function dedupeEarliest(list: Dated[]): Dated[] {
  const by = new Map<string, Dated>()
  for (const d of list) {
    const prev = by.get(d.id)
    if (!prev || d.date < prev.date) by.set(d.id, d)
  }
  return [...by.values()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

/** Combine two records (import onto this device): union of days, marks and achievements; earliest dates win. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const chests = new Map<ISODate, ChestRecord>()
  for (const c of [...a.chests, ...b.chests]) {
    const prev = chests.get(c.week)
    if (!prev || c.date < prev.date) chests.set(c.week, c)
  }
  const later = (x: ISODate | null, y: ISODate | null) => (x && y ? (x > y ? x : y) : (x ?? y))
  return {
    version: 1,
    days: uniqSorted([...a.days, ...b.days]),
    lastVisit: later(a.lastVisit, b.lastVisit),
    returnedOn: later(a.returnedOn, b.returnedOn),
    chests: [...chests.values()].sort((x, y) => x.week.localeCompare(y.week)),
    achievements: dedupeEarliest([...a.achievements, ...b.achievements]),
    marks: uniqSorted([...a.marks, ...b.marks]),
    started: uniqSorted([...(a.started ?? []), ...(b.started ?? [])]),
    finished: uniqSorted([...(a.finished ?? []), ...(b.finished ?? [])]),
    avatars: dedupeEarliest([...a.avatars, ...b.avatars]),
    borders: dedupeEarliest([...a.borders, ...b.borders]),
    // The choice on this device wins; a device still on the plain token takes the imported choice.
    token: a.token.avatar === DEFAULT_AVATAR && a.token.border === DEFAULT_BORDER ? b.token : a.token,
    looks: dedupeEarliest([...a.looks, ...b.looks]),
    // Looks likewise: this device's picks (including "each campaign's own"), filled in from the other where this one has made none.
    lookChoice: { ...(b.lookChoice ?? {}), ...(a.lookChoice ?? {}) },
    ...withRank(mergeRank(a.rank, b.rank)),
  }
}

/**
 * Fold the campaigns' own days, legacy marks and token unlocks into the record
 * (never future dates). Same object when nothing changed.
 *
 * Days already in the record stay, even ones after today: another device with
 * a later clock may have recorded them, and dropping them here would undo
 * every merge with the cloud, so the two would sync forever.
 */
export function syncProgress(p: Progress, states: GameState[], today: ISODate): Progress {
  const days = uniqSorted([...p.days, ...states.flatMap(playedDates).filter((d) => d <= today)])
  const marks = uniqSorted([...p.marks, ...states.flatMap((s) => s.legacy ?? [])])
  // A hero's token is earned by playing that hero, however they came to the run (start, hero pick, prologue).
  const heroes = states.flatMap((s) => (s.hero ? [s.hero.defId] : []))
  const unlocked = states.flatMap((s) => tokenUnlocksFor(s.campaignId, playedDates(s).length))
  // Desk-wide unlocks come with achievements (the gilded rim, the traveller's rims and tokens).
  // …and with avatar Rank (its high-water mark, so a retune never takes one away).
  const rankIds = p.rank?.high.unlocks ?? []
  const deskUnlocks = [...achievementUnlocks(p.achievements.map((a) => a.id)), ...rankRewards().filter((c) => rankIds.includes(c.id))]
  const isEmblem = (id: string) => id.endsWith('-emblem')
  const avatars = addDated(p.avatars, [...heroes, ...unlocked.filter(isEmblem), ...deskUnlocks.filter((c) => c.category === 'avatar').map((c) => c.id)], today)
  const borders = addDated(p.borders, [...unlocked.filter((id) => !isEmblem(id)), ...deskUnlocks.filter((c) => c.category === 'border').map((c) => c.id)], today)
  const started = uniqSorted([...(p.started ?? []), ...states.map((s) => s.campaignId)])
  const finished = uniqSorted([...(p.finished ?? []), ...states.filter((s) => s.finished).map((s) => s.campaignId)])
  // A campaign's looks are earned for every campaign once any run of it reaches their milestones.
  const looks = addDated(p.looks, [...states.flatMap((s) => stylesUnlocked(s.campaignId, playedDates(s).length).map((x) => x.id)), ...deskStylesFor([...p.achievements.map((a) => a.id), ...rankIds]).map((x) => x.id)], today)
  const lookChoice = p.lookChoice ?? adoptedLooks(states, looks)
  const same =
    days.length === p.days.length && marks.length === p.marks.length && avatars === p.avatars && borders === p.borders && looks === p.looks && lookChoice === p.lookChoice &&
    started.length === (p.started ?? []).length && finished.length === (p.finished ?? []).length
  return same ? p : { ...p, days, marks, started, finished, avatars, borders, looks, lookChoice }
}

/** Records from before looks were desk-wide: take, per category, an earned look a run had chosen. */
function adoptedLooks(states: GameState[], looks: Dated[]): Record<string, string | null> {
  const out: Record<string, string | null> = {}
  for (const s of states) {
    for (const [category, id] of Object.entries(s.style ?? {})) {
      if (id && !(category in out) && looks.some((l) => l.id === id)) out[category] = id
    }
  }
  return out
}

function addDated(list: Dated[], ids: string[], today: ISODate): Dated[] {
  const fresh = [...new Set(ids)].filter((id) => !list.some((d) => d.id === id))
  return fresh.length ? [...list, ...fresh.map((id) => ({ id, date: today }))] : list
}

/** Note a visit. Coming back after AWAY_DAYS or more records the return date. */
export function recordVisit(p: Progress, today: ISODate): Progress {
  const away = p.lastVisit !== null && daysBetween(p.lastVisit, today) >= AWAY_DAYS
  const lastVisit = p.lastVisit && p.lastVisit > today ? p.lastVisit : today
  const returnedOn = away ? today : p.returnedOn
  if (lastVisit === p.lastVisit && returnedOn === p.returnedOn) return p
  return { ...p, lastVisit, returnedOn }
}

/** Is the player owed a "Well rested" welcome today? */
export function welcomeDue(p: Progress, today: ISODate): boolean {
  return p.returnedOn === today
}

export function daysInWeek(p: Progress, week: ISODate): number {
  return p.days.filter((d) => weekStart(d) === week).length
}

/**
 * Weeks whose chest may be opened now: this week and last (so catching up on
 * last week's pages still counts), each with CHEST_DAYS days played and not
 * yet opened. Oldest first.
 */
export function chestsAvailable(p: Progress, today: ISODate): ISODate[] {
  const thisWeek = weekStart(today)
  const weeks = [addDays(thisWeek, -7), thisWeek]
  return weeks.filter((w) => daysInWeek(p, w) >= CHEST_DAYS && !p.chests.some((c) => c.week === w))
}

/** Record an opened chest (no-op when that week's chest is already open or not earned). */
export function recordChest(p: Progress, week: ISODate, campaignId: string, today: ISODate): Progress {
  if (!chestsAvailable(p, today).includes(week)) return p
  return { ...p, chests: [...p.chests, { week, campaignId, date: today }] }
}

export function recordAchievements(p: Progress, ids: string[], today: ISODate): Progress {
  const fresh = ids.filter((id) => !p.achievements.some((a) => a.id === id))
  return fresh.length ? { ...p, achievements: [...p.achievements, ...fresh.map((id) => ({ id, date: today }))] } : p
}
