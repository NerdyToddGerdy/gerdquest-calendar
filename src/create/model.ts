// The campaign studio's view of a draft: a campaign pack (engine types) that
// may still be unfinished. Everything here is pure, so it can be tested
// without the page. The studio never invents a format of its own: what it
// edits is exactly what the game loads (the newest pack format).
import { addDays, parseISO, toISO, weekday } from '@questender/engine/calendar'
import { PACK_FORMAT } from '@questender/engine/packFormat'
import template from './campaign-template.json'
import type { AchievementUnlock, Campaign, Day, EnemyDef, FriendDef, CraftDef, HeroDef, ItemDef, PackAchievement, Step } from '@questender/engine/types'

/** A draft as the studio edits it: a pack, with the content lists always present. */
/** Damage and ability dice, as [value, name] choices. */
export const DICE = [4, 6, 8, 10, 12].map((d) => [String(d), `d${d}`] as const)

export type DraftPack = Campaign & { content: NonNullable<Campaign['content']> }

/** Lower-case letters, digits and dashes, as pack ids must be. */
export const slug = (s: string, fallback = 'campaign') =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || fallback

/** The first date in `year` that falls on `day` (0 = Sunday … 6 = Saturday). */
export function firstWeekdayOf(year: number, day: number): string {
  const jan1 = toISO(year, 1, 1)
  return addDays(jan1, (day - weekday(jan1) + 7) % 7)
}

export interface Dating {
  /** The year the pages are written for. */
  year: number
  /** Weekday of the first page (0 = Sunday). Runs always start on this weekday. */
  startWeekday: number
  /** Saturday and Sunday share one page. */
  weekendPages: boolean
  /**
   * A seasonal campaign (`season` in the pack): every run starts on the 1st of
   * this month (1–12), each year, with one page a day. Then `startWeekday`
   * and `weekendPages` don't apply.
   */
  season?: { month: number; label: string }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** A month's name, 1–12. */
export const monthName = (m: number) => MONTHS[m - 1] ?? ''
/** What the Bookshop calls a seasonal campaign until its writer names it: "April event". */
export const seasonLabel = (m: number) => `${monthName(m)} event`
/** Days in a month of a year. */
export const daysInMonth = (year: number, m: number) => new Date(Date.UTC(year, m, 0)).getUTCDate()

/**
 * How a pack is dated now: its first date, and its saved weekend setting (for
 * an older draft without one, whether any page already covers a weekend).
 */
export function datingOf(p: Pick<Campaign, 'firstDate' | 'authoredYear' | 'pages' | 'weekendPages' | 'season'>): Dating {
  return {
    year: p.authoredYear,
    startWeekday: weekday(p.firstDate),
    weekendPages: p.weekendPages ?? p.pages.some((d) => (d.span ?? 1) > 1),
    ...(p.season ? { season: { month: p.season.month, label: p.season.label } } : {}),
  }
}

/**
 * Give every page its date: one a day from the first `startWeekday` of the
 * year; with weekend pages, a page that lands on a Saturday covers Sunday too.
 * Also sets `firstDate`, `authoredYear`, `pageCount` and `weekendPages` (kept
 * so the choice holds while no page reaches a Saturday yet).
 */
export function datePages<T extends Pick<Campaign, 'pages' | 'firstDate' | 'authoredYear' | 'pageCount' | 'weekendPages'> & { season?: Campaign['season'] }>(p: T, d: Dating): T {
  // A seasonal campaign starts on the 1st of its month, one page a day; otherwise on the first `startWeekday` of the year.
  const first = d.season ? toISO(d.year, d.season.month, 1) : firstWeekdayOf(d.year, d.startWeekday)
  const weekends = !d.season && d.weekendPages
  let at = first
  const pages = p.pages.map((page) => {
    const { year: _y, month, day } = parseISO(at)
    const span = weekends && weekday(at) === 6 ? 2 : 1
    at = addDays(at, span)
    const { span: _old, ...rest } = page
    return { ...rest, month, day, ...(span > 1 ? { span } : {}) }
  })
  const { season: _season, ...rest } = p
  return { ...rest, pages, firstDate: first, authoredYear: d.year, pageCount: pages.length, weekendPages: weekends, ...(d.season ? { season: { month: d.season.month, label: d.season.label.trim() || seasonLabel(d.season.month) } } : {}) } as T
}

/** The real dates a page covers, for labels in the editor. */
export function pageDates(p: Pick<Campaign, 'authoredYear'>, page: Day): string[] {
  if (!page.month || !page.day) return []
  const first = toISO(p.authoredYear, page.month, page.day)
  return Array.from({ length: page.span ?? 1 }, (_, i) => addDays(first, i))
}

// ---------- what the player does on a page ----------

export const ACTIONS = ['story', 'combat', 'dogfight', 'shop', 'rest', 'explore'] as const
export type ActionKind = (typeof ACTIONS)[number]
export const ACTION_LABELS: Record<ActionKind, string> = {
  story: 'Story and choices',
  combat: 'Combat',
  dogfight: 'Dogfight (ship battle)',
  shop: 'Shop',
  rest: 'Rest',
  explore: 'Explore (any order, hidden finds)',
}

/** The page's main action, as the studio shows it. */
export function actionOf(d: Day): ActionKind {
  if (d.combat) return 'combat'
  if (d.dogfight) return 'dogfight'
  if (d.shop) return 'shop'
  if (d.rest) return 'rest'
  if (d.anyOrder || d.icons?.length) return 'explore'
  return 'story'
}

const fightText = { rounds: 3, intro: 'Something blocks the way.', winText: 'You win through.', loseText: 'You are driven back.' }

/** The page with a new main action: the old action's parts go, the new one gets a starting shape. Text and steps stay. */
export function setAction(d: Day, kind: ActionKind, firstEnemy?: string, firstCraft?: string): Day {
  const { combat: _c, dogfight: _f, shop: _s, rest: _r, anyOrder: _a, icons: _i, ...rest } = d
  switch (kind) {
    case 'story':
      return rest
    case 'combat':
      return { ...rest, combat: { ...fightText, enemies: firstEnemy ? [firstEnemy] : [] } }
    case 'dogfight':
      return { ...rest, dogfight: { ...fightText, craft: firstCraft ? [firstCraft] : [] } }
    case 'shop':
      return { ...rest, shop: { items: [] } }
    case 'rest':
      return { ...rest, rest: true }
    case 'explore':
      return { ...rest, anyOrder: true, icons: [] }
  }
}

// ---------- new things ----------

export const newStep = (): Step => ({ options: [{ label: 'Go on', result: 'You go on.' }] })

export function newDay(pack: Pick<Campaign, 'id' | 'pages'>): Day {
  const ids = new Set(pack.pages.map((p) => p.id))
  let n = pack.pages.length + 1
  while (ids.has(`${pack.id}-${n}`)) n++
  return { id: `${pack.id}-${n}`, title: `Day ${pack.pages.length + 1}`, scene: 'inn', text: '', steps: [newStep()] }
}

/** A unique id from a name, among `taken`. */
export function uniqueId(prefix: string, name: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  const base = `${prefix}-${slug(name, 'new')}`
  let id = base
  for (let i = 2; used.has(id); i++) id = `${base}-${i}`
  return id
}

export const newHero = (id: string, name = 'New hero'): HeroDef => ({
  id,
  name,
  title: 'Wanderer',
  blurb: '',
  color: '#8a5300',
  traits: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
  maxHp: 10,
  atk: 1,
  def: 10,
  dmgDie: 6,
  weapon: 'Walking stick',
  glint: 5,
  abilities: [],
  levels: {},
})

export const newEnemy = (id: string, name = 'New foe'): EnemyDef => ({ id, name, text: '', ac: 10, toughness: 1, hits: 12, dmg: 2 })
/** A friend starts without a picture; the checks ask for one. */
export const newFriend = (id: string, name = 'New friend'): FriendDef => ({ id, name })
export const newCraft = (id: string, name = 'New craft'): CraftDef => ({ id, name, text: '', evade: 50, aim: 40, dmg: 2, reduced: 1 })
export const newItem = (id: string, name = 'New item'): ItemDef => ({ id, name, text: '', price: 5, kind: 'heal', die: 4, bonus: 1 })
export const newAchievement = (id: string): PackAchievement => ({ id, name: 'New achievement', hint: 'Keep going.', text: 'Well done.', when: { kind: 'finish' } })

/** A fresh draft: one page, the base heroes, the newest pack format. */
export function emptyPack(title: string, today: string): DraftPack {
  const id = slug(title)
  const year = parseISO(today).year + 1
  const base: DraftPack = {
    id,
    title,
    blurb: '',
    authoredYear: year,
    rulesetId: 'modern',
    packFormat: PACK_FORMAT,
    pageCount: 1,
    firstDate: firstWeekdayOf(year, 1),
    pages: [],
    content: { heroes: [], abilities: [], items: [], enemies: [], craft: [] },
    achievements: [],
  }
  base.pages = [newDay(base)]
  return datePages(base, { year, startWeekday: 1, weekendPages: false })
}

/** A draft from the server: whatever was saved, filled out so every editor has its lists. */
export function asDraftPack(raw: Record<string, unknown>, today: string): DraftPack {
  const title = typeof raw.title === 'string' && raw.title ? raw.title : 'Untitled campaign'
  if (!Array.isArray(raw.pages)) return emptyPack(title, today)
  const p = raw as unknown as DraftPack
  return { ...p, content: { heroes: [], abilities: [], items: [], enemies: [], craft: [], ...(p.content ?? {}) }, achievements: p.achievements ?? [] }
}

/** The id prefix of everything in the campaign template (src/create/campaign-template.json). */
export const TEMPLATE_ID = 'my-campaign'

/**
 * The template as a draft titled `title`: the campaign id and every id in it
 * (days, hero, foe, item, achievement) start with the title's slug instead of
 * "my-campaign", so campaigns started from it don't share ids.
 */
export function templateFor(title: string): Record<string, unknown> {
  const id = slug(title)
  const json = JSON.stringify(template).replaceAll(`"${TEMPLATE_ID}`, `"${id}`)
  return { ...(JSON.parse(json) as Record<string, unknown>), title }
}

/**
 * A draft from JSON a creator pasted or picked (like the campaign template).
 * Only the shape is checked here: the server's checks list every problem once
 * it's saved, as for any draft.
 */
export function packFromJson(text: string, today: string): { pack: DraftPack } | { error: string } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return { error: `That isn't JSON: ${(e as Error).message}` }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'That JSON isn\'t a campaign: it should be one object, like the template.' }
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.pages) || r.pages.length === 0) return { error: 'That campaign has no "pages" list, or the list is empty.' }
  if (r.pages.some((d) => !d || typeof d !== 'object' || Array.isArray(d))) return { error: 'Every entry in "pages" should be an object, like the template\'s days.' }
  return { pack: asDraftPack(r, today) }
}

/**
 * The pack as it is saved: empty content lists and an empty achievement list
 * are left out, and the format is the newest, so a draft started before a new
 * feature (like map choices) can use it.
 */
export function toSaved(p: DraftPack): Record<string, unknown> {
  const content = Object.fromEntries(Object.entries(p.content).filter(([, v]) => Array.isArray(v) && v.length))
  const { content: _c, achievements, ...rest } = p
  const packFormat = Math.max(p.packFormat ?? 1, PACK_FORMAT)
  return { ...rest, packFormat, ...(Object.keys(content).length ? { content } : {}), ...(achievements?.length ? { achievements } : {}) }
}

// ---------- what achievements can wait for ----------

/** Every story flag and legacy mark the pages can set, and every fight page's won flag. */
export function unlockChoices(p: Pick<Campaign, 'pages'>): { flags: string[]; marks: string[]; pages: { id: string; title: string }[] } {
  const flags = new Set<string>()
  const marks = new Set<string>()
  for (const d of p.pages) {
    const fx = [
      ...d.steps.flatMap((s) => s.options.flatMap((o) => [...(o.effects ?? []), ...(o.bands ?? []).flatMap((b) => b.effects ?? [])])),
      ...(d.combat?.win ?? []), ...(d.combat?.lose ?? []), ...(d.dogfight?.win ?? []), ...(d.dogfight?.lose ?? []),
    ]
    for (const e of fx) {
      if (e.type === 'flag') flags.add(e.id)
      if (e.type === 'legacy') marks.add(e.id)
    }
    if (d.combat || d.dogfight) flags.add(`won:${d.id}`)
  }
  return { flags: [...flags].sort(), marks: [...marks].sort(), pages: p.pages.map((d) => ({ id: d.id, title: d.title })) }
}

/** How an unlock reads in the editor's list. */
export function describeUnlock(w: AchievementUnlock, pages: { id: string; title: string }[]): string {
  switch (w.kind) {
    case 'page':
      return `Complete "${pages.find((p) => p.id === w.page)?.title ?? w.page}"`
    case 'flag':
      return w.id.startsWith('won:') ? `Win the fight on "${pages.find((p) => `won:${p.id}` === w.id)?.title ?? w.id.slice(4)}"` : `Story flag "${w.id}" set`
    case 'legacy':
      return `Legacy mark "${w.id}" earned`
    case 'finish':
      return 'Finish the campaign'
    case 'daysPlayed':
      return `Play ${w.n} days`
    case 'fightsWon':
      return `Win ${w.n} fights`
    case 'flagCount':
      return `${w.n} story flags starting "${w.prefix}" set`
    case 'seasons':
      return `Play it in ${w.n} different years`
  }
}
