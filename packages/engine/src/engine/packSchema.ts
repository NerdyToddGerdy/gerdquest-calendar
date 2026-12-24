// Runtime schema for a campaign pack (the full Campaign: catalog entry, pages
// and content), so a pack that arrives as JSON (built to dist/packs, or later
// fetched from storage) is checked before the engine sees it.
//
// Bundled packs are also checked by tsc; this catches what tsc can't: a
// hand-edited or stale JSON file, a typo'd field, or a page that names an
// enemy, item or hero no pack defines. Objects are strict, so an unknown key
// (a misspelt field) fails rather than being silently ignored.
import { z } from 'zod'
import { EMBLEM_ARTS, MAX_FRIENDS, WEATHERS, RIM_MOTIFS, type Campaign, type ContentPack } from './types'
import { fromManifest, fromReleased, isStub, withMonth, type MonthChunk, type MonthRef, type PackManifest } from './packChunks'
import { IMAGE_KEY } from './images'
import { tooNewProblems } from './packFormat'
import { COUNT_REQUIREMENT } from './requirement'
import type { ReleasedPack } from './packRelease'
import { RULESETS } from './ruleset'
import type { RulesetId } from './types'

const trait = z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha'])
const statKey = z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha', 'atk', 'def', 'dmg', 'maxHp', 'roll'])
const gearSlot = z.enum(['head', 'body', 'hands', 'feet', 'trinket'])
const slotKind = z.enum(['check', 'attack', 'damage', 'defense', 'aim', 'evasion'])
const poolId = z.enum(['spell', 'chi', 'charges', 'surge'])
const suit = z.enum(['hearts', 'diamonds', 'clubs', 'spades'])
const compartment = z.enum(['drive', 'helm', 'sickbay', 'guns', 'bunks', 'hold'])
const int = z.number().int()
const text = z.string()
const id = z.string().min(1)
const partial = <K extends z.ZodEnum>(k: K) => z.partialRecord(k, z.number())

// ---------- content definitions ----------

const abilityBase = { id, name: text, text, cost: z.strictObject({ pool: poolId, amount: int }).optional() }
const per = z.enum(['page', 'rest'])
const ability = z.discriminatedUnion('kind', [
  z.strictObject({ ...abilityBase, kind: z.literal('passive'), bonus: int, tags: z.array(z.string()) }),
  z.strictObject({ ...abilityBase, kind: z.literal('reroll'), per, uses: int }),
  z.strictObject({ ...abilityBase, kind: z.literal('addDie'), per, uses: int, die: int, slots: z.array(slotKind) }),
  z.strictObject({ ...abilityBase, kind: z.literal('heal'), per, uses: int, die: int, bonus: int }),
])

const itemBase = { id, name: text, text, price: int }
const item = z.discriminatedUnion('kind', [
  z.strictObject({ ...itemBase, kind: z.literal('heal'), die: int, bonus: int }),
  z.strictObject({ ...itemBase, kind: z.literal('slotDie'), die: int, slots: z.array(slotKind) }),
  z.strictObject({ ...itemBase, kind: z.literal('pageBonus'), stat: statKey, amount: int, die: int.optional() }),
  z.strictObject({ ...itemBase, kind: z.literal('boon') }),
  z.strictObject({ ...itemBase, kind: z.literal('reroll'), carry: int.min(1) }),
  z.strictObject({ ...itemBase, kind: z.literal('ration') }),
  z.strictObject({ ...itemBase, kind: z.literal('cure') }),
  z.strictObject({ ...itemBase, kind: z.literal('gear'), slot: gearSlot, bonus: partial(statKey), magical: z.boolean().optional() }),
  z.strictObject({ ...itemBase, kind: z.literal('upgrade'), bonus: partial(statKey), stackMax: int, tags: z.array(z.string()).optional() }),
])

const levelSpec = z.strictObject({
  maxHp: int,
  atk: int.optional(),
  def: int.optional(),
  dmgDie: int.optional(),
  traits: partial(trait).optional(),
  ability: z.string().optional(),
  pools: partial(poolId).optional(),
})

// An uploaded picture (pages, heroes, foes): only a content-hashed key on the
// app's own assets host, so a pack never points at an outside URL.
const image = z.strictObject({ key: z.string().regex(IMAGE_KEY, 'an uploaded image key like img/<sha256>.webp'), alt: text.min(1) })
// A page's picture is cropped to the scene's 2:1 box: `focus` is the point (in
// percent of the picture) the crop keeps in view, like CSS object-position.
const percent = int.min(0).max(100)
const pageImage = image.extend({ frame: z.enum(['wide', 'square', 'tall']).optional(), focus: z.strictObject({ x: percent, y: percent }).optional() })

const hero = z.strictObject({
  id,
  name: text,
  title: text,
  blurb: text,
  color: text,
  traits: z.record(trait, int),
  maxHp: int,
  atk: int,
  def: int,
  dmgDie: int,
  weapon: text,
  glint: int,
  abilities: z.array(z.string()),
  levels: z.record(z.string().regex(/^\d+$/), levelSpec),
  pools: partial(poolId).optional(),
  image: image.optional(),
})

const memberEffect = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('slotBonus'), slots: z.array(slotKind), amount: int }),
  z.strictObject({ type: z.literal('heal'), amount: int }),
])
const member = z.strictObject({
  id,
  name: text,
  kind: z.enum(['critter', 'bug']),
  maxHp: int,
  fee: int,
  text,
  abilities: z.array(z.strictObject({ name: text, suits: z.array(suit), target: int, effect: memberEffect })),
  follower: z.strictObject({ upkeep: int, grants: z.array(z.string()) }).optional(),
})

const enemy = z.strictObject({ id, name: text, text, ac: int, toughness: int, health: int.optional(), hits: int, dmg: int, image: image.optional(), boss: z.boolean().optional() })
const friend = z.strictObject({ id, name: text, image, seat: z.strictObject({ x: percent, y: percent }).optional() })

const shipStats = z.strictObject({ aim: int.optional(), evasion: int.optional(), shield: int.optional(), integrity: int.optional() })
const ship = z.strictObject({ id, name: text, text, aim: int, evasion: int, shield: int, integrity: int })
const crew = z.strictObject({ id, name: text, text, fee: int, bonus: shipStats })
const upgrade = z.strictObject({ id, name: text, text, price: int, compartment, bonus: shipStats })
const craft = z.strictObject({ id, name: text, text, evade: int, aim: int, dmg: int, reduced: int })

const contentPack = z.strictObject({
  heroes: z.array(hero).optional(),
  abilities: z.array(ability).optional(),
  items: z.array(item).optional(),
  enemies: z.array(enemy).optional(),
  members: z.array(member).optional(),
  ships: z.array(ship).optional(),
  crew: z.array(crew).optional(),
  upgrades: z.array(upgrade).optional(),
  craft: z.array(craft).optional(),
  friends: z.array(friend).optional(),
})

// ---------- pages ----------

const effect = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('damage'), amount: int }),
  z.strictObject({ type: z.literal('heal'), amount: int }),
  z.strictObject({ type: z.literal('glint'), amount: int }),
  z.strictObject({ type: z.literal('virtue'), amount: int }),
  z.strictObject({ type: z.literal('item'), id, qty: int.optional() }),
  z.strictObject({ type: z.literal('condition'), poisoned: z.boolean().optional(), cursed: z.boolean().optional() }),
  z.strictObject({ type: z.literal('pageBonus'), stat: statKey, amount: int }),
  z.strictObject({ type: z.literal('travel'), rations: int }),
  z.strictObject({ type: z.literal('levelUp') }),
  z.strictObject({ type: z.literal('boon') }),
  z.strictObject({ type: z.literal('setHero'), heroId: id, carry: z.array(z.enum(['glint', 'inventory', 'gear'])).optional() }),
  z.strictObject({ type: z.literal('ship'), give: z.string().optional(), parts: int.optional(), repair: int.optional() }),
  z.strictObject({ type: z.literal('legacy'), id }),
  z.strictObject({ type: z.literal('flag'), id }),
])
const effects = z.array(effect).optional()

const band = z.strictObject({ min: int.optional(), max: int.optional(), text, effects })
const option = z.strictObject({
  label: text,
  check: z.strictObject({ trait, tags: z.array(z.string()).optional() }).optional(),
  bands: z.array(band).optional(),
  result: text.optional(),
  effects,
  requires: z.string().optional(),
  hideLocked: z.boolean().optional(),
  at: z.strictObject({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).optional(),
})
const step = z.strictObject({ title: text.optional(), options: z.array(option).min(1) })
const fight = { rounds: int, intro: text, winText: text, loseText: text, win: effects, lose: effects }

const day = z.strictObject({
  id,
  title: text,
  // Any scene name: an unknown one is drawn with a generic background.
  scene: z.string().min(1),
  text,
  note: text.optional(),
  steps: z.array(step),
  anyOrder: z.boolean().optional(),
  combat: z.strictObject({ enemies: z.array(id).min(1), ...fight }).optional(),
  dogfight: z.strictObject({ craft: z.array(id).min(1), ...fight }).optional(),
  icons: z.array(z.strictObject({ kind: z.enum(['pickpocket', 'loot']), x: z.number(), y: z.number() })).optional(),
  shop: z.strictObject({ items: z.array(z.strictObject({ id, price: int })), hires: z.array(id).optional() }).optional(),
  dock: z
    .strictObject({ crew: z.array(id).optional(), upgrades: z.array(z.strictObject({ id, price: int })).optional(), partsPrice: int.optional() })
    .optional(),
  rest: z.boolean().optional(),
  month: int.min(1).max(12).optional(),
  day: int.min(1).max(31).optional(),
  span: int.min(1).optional(),
  opening: z.array(z.strictObject({ text: text.min(1), if: z.string().min(1).optional() })).min(1).optional(),
  image: pageImage.optional(),
  imageIf: z.array(pageImage.extend({ if: z.string().min(1) })).min(1).optional(),
  friends: z.array(id).max(MAX_FRIENDS).optional(),
  mount: id.optional(),
  weather: z.enum(WEATHERS).optional(),
})

const calendar = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('months'), months: z.array(z.string().min(1)).length(12) }),
  z.strictObject({ kind: z.literal('doors'), last: z.string().min(1).optional() }),
  z.strictObject({ kind: z.literal('count'), prefix: z.string().min(1), start: int }),
])

// ---------- rewards and looks (catalog entry) ----------

// Colours from a pack end up in inline CSS, so only plain hex colours are allowed.
const hex = z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i, 'a hex colour like #3fa2c7')
const name = text.min(1)
const named = z.strictObject({ name, text: name })
const styleLook = z.strictObject({ name, tint: hex.optional() })
const rim = z.strictObject({ name, outer: hex, inner: hex, motif: z.enum(RIM_MOTIFS).optional() })

const rewards = z.strictObject({
  milestones: z
    .array(int.min(1))
    .min(5)
    .max(8)
    .refine((m) => m.every((d, i) => i === 0 || d > m[i - 1]!), 'milestones must rise'),
  keepsakes: z.array(named).min(5).max(8),
  styles: z.strictObject({ paper: styleLook, dice: styleLook, edge: styleLook }),
  rims: z.tuple([rim, rim]),
  emblem: z.strictObject({ name, art: z.enum(EMBLEM_ARTS) }),
  finish: named,
}).refine((r) => r.keepsakes.length === r.milestones.length, { message: 'one keepsake per milestone', path: ['keepsakes'] })

const count = int.min(1)
const unlock = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('page'), page: id }),
  z.strictObject({ kind: z.literal('flag'), id }),
  z.strictObject({ kind: z.literal('legacy'), id }),
  z.strictObject({ kind: z.literal('finish') }),
  z.strictObject({ kind: z.literal('daysPlayed'), n: count }),
  z.strictObject({ kind: z.literal('fightsWon'), n: count }),
  z.strictObject({ kind: z.literal('flagCount'), prefix: z.string().min(1), n: count }),
  z.strictObject({ kind: z.literal('seasons'), n: int.min(2).max(10) }),
])
const achievement = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/, 'lower-case letters, digits and dashes'), name, hint: name, text: name, when: unlock })

const theme = z.strictObject({
  scene: z.string().min(1),
  mood: name,
  tags: z.array(name),
  color: z.strictObject({ light: hex, dark: hex }),
  className: z.string().regex(/^theme-[a-z-]+$/, 'a theme-… class').optional(),
  // Studio and publishing only: lifted out into the catalog listing, never in a published pack or entry (CampaignTheme.cover).
  cover: image.optional(),
})

/** The catalog entry fields every pack carries (the small, always-loaded part). */
export const entryShape = {
  id: z.string().regex(/^[a-z0-9-]+$/, 'lower-case letters, digits and dashes'),
  title: text.min(1),
  blurb: text,
  credits: z.array(z.strictObject({ role: z.enum(['writer', 'artist']), name: text.min(1).max(80), user: z.string().max(128).optional() })).max(8).optional(),
  authoredYear: int,
  rulesetId: z.enum(Object.keys(RULESETS) as [RulesetId, ...RulesetId[]]),
  packFormat: int.min(1).optional(),
  enemyHealth: z.number().positive().optional(),
  pageCount: int.min(1),
  chaptersWritten: int.optional(),
  chaptersPlanned: int.optional(),
  firstDate: z.iso.date(),
  weekendPages: z.boolean().optional(),
  heroIds: z.array(id).min(1).optional(),
  startHero: id.optional(),
  startItems: z.record(z.string(), int).optional(),
  lootTable: z.array(id).optional(),
  prologuePages: int.min(0).optional(),
  tutorial: z.boolean().optional(),
  season: z.strictObject({ month: int.min(1).max(12), label: text.min(1), leapDayPage: z.boolean().optional() }).optional(),
  version: z.string().optional(),
  rewards: rewards.optional(),
  theme: theme.optional(),
  achievements: z.array(achievement).optional(),
}

/** The schema for a catalog entry on its own (e.g. a catalog listing fetched from storage). */
export const entrySchema = z.strictObject(entryShape)

/**
 * A Bookshop listing (the commerce service's public catalog): only what a
 * card shows. Matches LISTING_FIELDS in @gerdquest/api-types/commerce.
 */
export const listingSchema = z.strictObject({
  id: entryShape.id,
  title: entryShape.title,
  blurb: entryShape.blurb,
  credits: entryShape.credits,
  rulesetId: entryShape.rulesetId,
  pageCount: entryShape.pageCount,
  chaptersWritten: entryShape.chaptersWritten,
  chaptersPlanned: entryShape.chaptersPlanned,
  season: entryShape.season,
  rewards: entryShape.rewards,
  theme: entryShape.theme,
})
export type Listing = z.infer<typeof listingSchema>

/** The schema for a whole pack: catalog entry fields, pages, content, calendar and legacy marks. */
export const packSchema = z.strictObject({
  ...entryShape,
  pages: z.array(day).min(1),
  content: contentPack.optional(),
  calendar: calendar.optional(),
  legacy: z.array(z.strictObject({ id, chapter: int, name: text, text })).optional(),
})

export class PackError extends Error {
  readonly campaignId: string
  readonly problems: string[]
  constructor(campaignId: string, problems: string[]) {
    const shown = problems.slice(0, 8).join('\n  ')
    const more = problems.length > 8 ? `\n  …and ${problems.length - 8} more` : ''
    super(`Campaign pack "${campaignId}" is invalid:\n  ${shown}${more}`)
    this.name = 'PackError'
    this.campaignId = campaignId
    this.problems = problems
  }
}

/**
 * A pack this app can't run: it needs a newer pack format or a ruleset this
 * app doesn't have. The message is for players (it asks them to update), and
 * `problems` says why.
 */
export class PackTooNewError extends PackError {
  readonly needsUpdate = true
  constructor(campaignId: string, title: string | undefined, problems: string[]) {
    super(campaignId, problems)
    this.name = 'PackTooNewError'
    this.message = `${title ? `"${title}"` : 'This campaign'} needs a newer version of GerdQuest Calendar. Reload the page to update.`
  }
}

/** Refuse a pack this app can't run before the strict schema sees fields it doesn't know. */
function refuseTooNew(data: unknown, cid: string): void {
  const problems = tooNewProblems(data)
  if (!problems.length) return
  const title = (data as { title?: unknown }).title
  throw new PackTooNewError(cid, typeof title === 'string' ? title : undefined, problems)
}

/**
 * Ids a pack's pages may refer to besides its own: the shared base content,
 * and anything else already registered.
 */
export type KnownIds = { [K in keyof ContentPack]-?: (id: string) => boolean }

/**
 * Check every id a pack's pages refer to (enemies, items, heroes, crew…)
 * against the pack's own content plus `known` (the registry).
 */
export function referenceProblems(c: Campaign, known: KnownIds): string[] {
  const own = Object.fromEntries(
    (Object.keys(known) as (keyof ContentPack)[]).map((k) => [k, new Set(((c.content?.[k] ?? []) as { id: string }[]).map((x) => x.id))]),
  ) as Record<keyof ContentPack, Set<string>>
  const what: Record<keyof ContentPack, string> = {
    heroes: 'hero', abilities: 'ability', items: 'item', enemies: 'enemy', members: 'party member',
    ships: 'ship', crew: 'crew member', upgrades: 'ship upgrade', craft: 'enemy craft', friends: 'friend',
  }
  const out: string[] = []
  const need = (kind: keyof ContentPack, ref: string, where: string) => {
    if (!own[kind].has(ref) && !known[kind](ref)) out.push(`${where}: unknown ${what[kind]} "${ref}"`)
  }
  for (const h of c.heroIds ?? []) need('heroes', h, 'heroIds')
  if (c.startHero) need('heroes', c.startHero, 'startHero')
  for (const i of Object.keys(c.startItems ?? {})) need('items', i, 'startItems')
  for (const h of c.content?.heroes ?? []) for (const a of h.abilities) need('abilities', a, `hero ${h.id}`)
  for (const h of c.content?.heroes ?? []) for (const l of Object.values(h.levels)) if (l.ability) need('abilities', l.ability, `hero ${h.id} levels`)
  for (const m of c.content?.members ?? []) for (const a of m.follower?.grants ?? []) need('abilities', a, `member ${m.id}`)
  const seen = new Set<string>()
  c.pages.forEach((p, i) => {
    const at = `page ${i + 1} (${p.id})`
    if (seen.has(p.id)) out.push(`${at}: duplicate page id`)
    seen.add(p.id)
    const fx = [
      ...p.steps.flatMap((s) => s.options.flatMap((o) => [...(o.effects ?? []), ...(o.bands ?? []).flatMap((b) => b.effects ?? [])])),
      ...(p.combat?.win ?? []),
      ...(p.combat?.lose ?? []),
      ...(p.dogfight?.win ?? []),
      ...(p.dogfight?.lose ?? []),
    ]
    for (const e of fx) {
      if (e.type === 'item') need('items', e.id, at)
      if (e.type === 'setHero') need('heroes', e.heroId, at)
      if (e.type === 'ship' && e.give) need('ships', e.give, at)
    }
    for (const e of p.combat?.enemies ?? []) need('enemies', e, at)
    for (const k of p.dogfight?.craft ?? []) need('craft', k, at)
    for (const f of p.friends ?? []) need('friends', f, at)
    if (p.mount) need('friends', p.mount, at)
    if (p.mount && p.friends?.includes(p.mount)) out.push(`${at}: the hero rides "${p.mount}", so take them out of the page's friends`)
    for (const s of p.shop?.items ?? []) need('items', s.id, `${at} shop`)
    for (const h of p.shop?.hires ?? []) need('members', h, `${at} shop`)
    for (const k of p.dock?.crew ?? []) need('crew', k, `${at} dock`)
    for (const u of p.dock?.upgrades ?? []) need('upgrades', u.id, `${at} dock`)
  })
  out.push(...formatThreeProblems(c), ...formatFourProblems(c), ...formatFiveProblems(c), ...formatSixProblems(c), ...formatSevenProblems(c), ...formatEightProblems(c), ...formatNineProblems(c), ...imageIfProblems(c), ...achievementProblems(c), ...countProblems(c))
  const expected = c.pageCount + (c.season?.leapDayPage ? 1 : 0)
  if (expected !== c.pages.length) out.push(`pageCount is ${c.pageCount}${c.season?.leapDayPage ? ' (+1 leap-day page)' : ''} but the pack has ${c.pages.length} pages`)
  if (c.season?.leapDayPage && c.season.month !== 2) out.push('season.leapDayPage needs season.month 2')
  return out
}

/** A pack using pack-format-3 features must say so, so an older app asks the player to update instead of rejecting a field. */
function formatThreeProblems(c: Campaign): string[] {
  const portraits = [...(c.content?.heroes ?? []), ...(c.content?.enemies ?? [])].some((x) => x.image)
  const uses = [c.pages.some((p) => p.image) && 'page images', portraits && 'hero and foe pictures', c.achievements?.length && 'achievements'].filter(Boolean)
  return uses.length && (c.packFormat ?? 1) < 3 ? [`packFormat: ${uses.join(' and ')} need packFormat 3`] : []
}

/** Map choices (an option's `at`) and the `weekendPages` setting need pack format 4. */
function formatFourProblems(c: Campaign): string[] {
  const maps = c.pages.some((p) => p.steps?.some((s) => s.options.some((o) => o.at)))
  const uses = [maps && 'map choices', c.weekendPages !== undefined && 'the weekendPages setting'].filter(Boolean)
  return uses.length && (c.packFormat ?? 1) < 4 ? [`packFormat: ${uses.join(' and ')} need packFormat 4`] : []
}

/** A page picture's `focus` (where the crop keeps in view) needs pack format 5. */
function formatFiveProblems(c: Campaign): string[] {
  return c.pages.some((p) => p.image?.focus || p.image?.frame) && (c.packFormat ?? 1) < 5 ? ['packFormat: picture framing (image.frame, image.focus) needs packFormat 5'] : []
}

/** Friends in a page's scene, and foes marked as bosses, need pack format 6. */
function formatSixProblems(c: Campaign): string[] {
  const friends = !!c.content?.friends?.length || c.pages.some((p) => p.friends)
  const uses = [friends && 'friends', c.content?.enemies?.some((e) => e.boss !== undefined) && 'foes marked as bosses'].filter(Boolean)
  return uses.length && (c.packFormat ?? 1) < 6 ? [`packFormat: ${uses.join(' and ')} need packFormat 6`] : []
}

/** A friend the hero rides, and where the rider sits, need pack format 7. */
function formatSevenProblems(c: Campaign): string[] {
  const uses = c.pages.some((p) => p.mount) || c.content?.friends?.some((f) => f.seat)
  return uses && (c.packFormat ?? 1) < 7 ? ['packFormat: riding a friend (mount, seat) needs packFormat 7'] : []
}

/** Weather in a page's scene needs pack format 8. */
function formatEightProblems(c: Campaign): string[] {
  return c.pages.some((p) => p.weather) && (c.packFormat ?? 1) < 8 ? ["packFormat: a page's weather needs packFormat 8"] : []
}

/** Other pictures for a page (`imageIf`) need pack format 9. */
function formatNineProblems(c: Campaign): string[] {
  return c.pages.some((p) => p.imageIf) && (c.packFormat ?? 1) < 9 ? ["packFormat: a page's other pictures (imageIf) need packFormat 9"] : []
}

/** A page's other pictures need one to stand in for, and an `if` the pack's pages can set. */
function imageIfProblems(c: Campaign): string[] {
  const stubs = c.pages.some(isStub)
  const { flags, marks } = settable(c)
  return c.pages.flatMap((p, i) => [
    ...(p.imageIf && !p.image ? [`pages.${i}.imageIf: the page needs its own image too, for when none of these fit`] : []),
    ...(stubs ? [] : (p.imageIf ?? []).flatMap((x, j) => {
      const id = x.if.replace(/^!/, '')
      return flags.has(id) || marks.has(id) ? [] : [`pages.${i}.imageIf.${j}.if: no page sets "${id}"`]
    })),
  ])
}

/** Every flag and legacy mark a pack's pages can set (fight pages add won:/lost:<page>). */
function settable(c: Campaign): { flags: Set<string>; marks: Set<string> } {
  const fx = c.pages.flatMap((p) => [
    ...p.steps.flatMap((s) => s.options.flatMap((o) => [...(o.effects ?? []), ...(o.bands ?? []).flatMap((b) => b.effects ?? [])])),
    ...(p.combat?.win ?? []), ...(p.combat?.lose ?? []), ...(p.dogfight?.win ?? []), ...(p.dogfight?.lose ?? []),
  ])
  const fights = c.pages.filter((p) => p.combat || p.dogfight)
  return {
    flags: new Set([...fx.flatMap((e) => (e.type === 'flag' ? [e.id] : [])), ...fights.flatMap((p) => [`won:${p.id}`, `lost:${p.id}`])]),
    marks: new Set(fx.flatMap((e) => (e.type === 'legacy' ? [e.id] : []))),
  }
}

/**
 * A counted requirement (`<prefix>*>=<n>`) must be reachable: the pack's pages
 * set at least n distinct flags or marks with that prefix. A malformed count
 * (a `*` that isn't `<prefix>*>=<n>`) is named rather than read as a flag.
 */
function countProblems(c: Campaign): string[] {
  if (c.pages.some(isStub)) return []
  const { flags, marks } = settable(c)
  const out: string[] = []
  for (const [i, p] of c.pages.entries())
    for (const [j, st] of p.steps.entries())
      for (const [k, o] of st.options.entries()) {
        const r = o.requires?.replace(/^!/, '')
        if (!r?.includes('*')) continue
        const at = `pages.${i}.steps.${j}.options.${k}.requires`
        const m = COUNT_REQUIREMENT.exec(r)
        if (!m) {
          out.push(`${at}: "${o.requires}" isn't a count: write <prefix>*>=<n>, like tb_guest_*>=12`)
          continue
        }
        const have = [...flags, ...marks].filter((f) => f.startsWith(m[1]!)).length
        if (have < Number(m[2])) out.push(`${at}: needs ${m[2]} flags starting "${m[1]}" but the pages set ${have}`)
      }
  return out
}

/**
 * Every achievement must be reachable: its page, flag or legacy mark must be
 * one the pack's pages can give, and its ids unique. A pack whose pages are
 * stubs (a manifest, or a released pack before every page is out) skips the
 * page-content checks; the full pack was checked when it was published.
 */
function achievementProblems(c: Campaign): string[] {
  const list = c.achievements ?? []
  if (!list.length) return []
  const out: string[] = []
  const ids = new Set<string>()
  for (const a of list) {
    if (ids.has(a.id)) out.push(`achievement ${a.id}: duplicate id`)
    ids.add(a.id)
  }
  if (c.pages.some(isStub)) return out
  const pages = new Set(c.pages.map((p) => p.id))
  const fightPages = c.pages.filter((p) => p.combat || p.dogfight)
  const { flags, marks } = settable(c)
  for (const a of list) {
    const w = a.when
    const at = `achievement ${a.id}`
    if (w.kind === 'page' && !pages.has(w.page)) out.push(`${at}: no page "${w.page}"`)
    if (w.kind === 'flag' && !flags.has(w.id)) out.push(`${at}: no page sets flag "${w.id}"`)
    if (w.kind === 'legacy' && !marks.has(w.id)) out.push(`${at}: no page gives legacy mark "${w.id}"`)
    if (w.kind === 'daysPlayed' && w.n > c.pages.length) out.push(`${at}: needs ${w.n} pages but the campaign has ${c.pages.length}`)
    if (w.kind === 'fightsWon' && w.n > fightPages.length) out.push(`${at}: needs ${w.n} fights won but the campaign has ${fightPages.length} fight page${fightPages.length === 1 ? '' : 's'}`)
    if (w.kind === 'flagCount') {
      const have = [...flags, ...marks].filter((f) => f.startsWith(w.prefix)).length
      if (have < w.n) out.push(`${at}: needs ${w.n} flags starting "${w.prefix}" but the pages set ${have}`)
    }
    if (w.kind === 'seasons' && !c.season) out.push(`${at}: only a seasonal campaign (one with "season") comes back in another year`)
  }
  return out
}

/**
 * Validate an untrusted pack (e.g. parsed JSON). Returns it typed as a
 * Campaign, or throws a PackError listing every problem with its path.
 */
export function parsePack(data: unknown, known: KnownIds, expectedId?: string): Campaign {
  const fallbackId = (data as { id?: unknown } | null)?.id
  const cid = expectedId ?? (typeof fallbackId === 'string' ? fallbackId : '?')
  refuseTooNew(data, cid)
  const r = packSchema.safeParse(data)
  if (!r.success) throw new PackError(cid, r.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`))
  // Keep the original object (not zod's copy) so content identity and key order are untouched.
  const c = data as Campaign
  const problems = referenceProblems(c, known)
  if (expectedId && c.id !== expectedId) problems.unshift(`id is "${c.id}", expected "${expectedId}"`)
  if (problems.length) throw new PackError(cid, problems)
  return c
}

// ---------- monthly pack files (issue #95) ----------
// A built pack is a manifest (the pack without page bodies) plus one file per
// authored month. Derived from packSchema, so fields added to a pack are
// accepted in the manifest too.

const monthRef = z.strictObject({ month: int.min(1).max(12), first: int.min(0), count: int.min(1), file: z.string().regex(/^[\w.-]+\.json$/) })

export const manifestSchema = packSchema.omit({ pages: true }).extend({
  format: z.literal('monthly'),
  stamp: z.string().min(1),
  dates: z.array(z.tuple([int.min(1).max(12), int.min(1).max(31), int.min(1)])).min(1),
  lastFight: int.min(-1),
  months: z.array(monthRef).min(1),
})

export const monthChunkSchema = z.strictObject({
  campaignId: id,
  month: int.min(1).max(12),
  first: int.min(0),
  pages: z.array(day).min(1),
  // Foes first fought this month (their definitions stay out of the manifest).
  content: z.strictObject({ enemies: z.array(enemy).optional(), craft: z.array(craft).optional() }).optional(),
})

const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)

/**
 * Validate an untrusted manifest and turn it into a campaign whose pages are
 * all stubs (see packChunks.ts). Checks that the months tile the pages exactly.
 */
export function parseManifest(data: unknown, known: KnownIds, expectedId: string): { manifest: PackManifest; campaign: Campaign } {
  refuseTooNew(data, expectedId)
  const r = manifestSchema.safeParse(data)
  if (!r.success) throw new PackError(expectedId, issues(r.error))
  const m = data as PackManifest
  const c = fromManifest(m)
  const problems = referenceProblems(c, known)
  if (m.id !== expectedId) problems.unshift(`id is "${m.id}", expected "${expectedId}"`)
  let next = 0
  for (const ref of m.months) {
    if (ref.first !== next) problems.push(`month ${ref.month} starts at page ${ref.first + 1}, expected ${next + 1}`)
    next = ref.first + ref.count
  }
  if (next !== m.dates.length) problems.push(`months cover ${next} pages but the pack has ${m.dates.length}`)
  if (problems.length) throw new PackError(expectedId, problems)
  return { manifest: m, campaign: c }
}

/** Validate an untrusted month file and put its pages into `c` (returns a new object). */
export function parseMonth(data: unknown, c: Campaign, ref: MonthRef, known: KnownIds): Campaign {
  const r = monthChunkSchema.safeParse(data)
  if (!r.success) throw new PackError(c.id, issues(r.error).map((x) => `month ${ref.month}: ${x}`))
  let next: Campaign
  try {
    next = withMonth(c, ref, data as MonthChunk)
  } catch (e) {
    throw new PackError(c.id, [(e as Error).message])
  }
  const problems = referenceProblems(next, known)
  if (problems.length) throw new PackError(c.id, problems)
  return next
}

// ---------- released packs (issue #3, step 2) ----------
// What the server sends for a paid campaign: the manifest fields (no month
// file list) and the bodies of the pages unlocked so far. See packRelease.ts.

export const releasedSchema = packSchema.omit({ pages: true }).extend({
  format: z.literal('released'),
  stamp: z.string().min(1),
  dates: z.array(z.tuple([int.min(1).max(12), int.min(1).max(31), int.min(1)])).min(1),
  lastFight: int.min(-1),
  released: int.min(0),
  pages: z.array(day),
})

/** Validate an untrusted released pack and turn it into a campaign (unreleased pages are stubs). */
export function parseReleased(data: unknown, known: KnownIds, expectedId: string): Campaign {
  refuseTooNew(data, expectedId)
  const r = releasedSchema.safeParse(data)
  if (!r.success) throw new PackError(expectedId, issues(r.error))
  let c: Campaign
  try {
    c = fromReleased(data as ReleasedPack)
  } catch (e) {
    throw new PackError(expectedId, [(e as Error).message])
  }
  const problems = referenceProblems(c, known)
  if (c.id !== expectedId) problems.unshift(`id is "${c.id}", expected "${expectedId}"`)
  if (problems.length) throw new PackError(expectedId, problems)
  return c
}
