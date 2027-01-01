// Game state and the single reducer that applies every player action.
import { COUNT_REQUIREMENT } from './requirement'
import { ability, heroDef, item, LOOT_TABLE, member } from './content'
import { stylesUnlocked, hasRerollKeepsake } from './rewards'
import { weekStart } from './calendar'
import { canTakeDown } from './shelf'
import { campaign, campaignEntry, campaignPages, DEFAULT_CAMPAIGN, isLotteryPage, isPageUnlocked, pageDate, pageTotal } from './campaign'
import { combatRounds, DEFAULT_HEALTH_FACTOR, resolveRound, rollRound, startCombat } from './combat'
import { resolveDeath } from './death'
import { addFeat, FEAT_BOSS_CRIT, FEAT_NAT1_WON, isBossPage } from './feats'
import { chestLoot } from './chest'
import { isD20, isNat1, isNat20, makeSlot, pickBand, slotTotal } from './dice'
import { lottery, sellPrice, travel } from './economy'
import {
  addItem,
  clampVirtue,
  createHero,
  damage,
  heal,
  itemCount,
  levelUp,
  markUsed,
  maxHp,
  usesLeft,
} from './hero'
import { activateWithCard, activateWithDice, canHire, drawCard, freshDeck, shuffle } from './party'
import { rest } from './rest'
import { stat } from './hero'
import { hireFollower, isFollower, payUpkeep, releaseFollower } from './followers'
import { canPay, growPools, pay, refillPools } from './pools'
import { checkMods } from './checks'
import { rules } from './ruleset'
import { makeRng, type Rng } from './rng'
import { applyShipEffect, dogfightDone, stepVehicle, type VehicleAction } from './vehicleActions'
import type {
  Day,
  DayProgress,
  Effect,
  GameState,
  GearSlot,
  Hero,
  JournalEntry,
  Mod,
  Option,
  PageImage,
  RollSlot,
  ShelvedWhy,
  WoundKind,
} from './types'
import { NOTES_MAX } from './types'

export type Action =
  | { type: 'NEW_GAME'; heroId?: string; seed: number; campaignId?: string; startDate?: string }
  | { type: 'CHOOSE'; step: number; option: number }
  | { type: 'USE_ABILITY'; ability: string; slot?: string }
  | { type: 'USE_BOON'; slot: string }
  | { type: 'USE_ITEM'; item: string; slot?: string }
  | { type: 'CALL_MEMBER'; index: number; slot?: string }
  | { type: 'CONFIRM' }
  | { type: 'ROLL_ROUND' }
  | { type: 'ICON'; index: number }
  | { type: 'PICKPOCKET'; take: boolean }
  | { type: 'BUY'; item: string }
  | { type: 'SELL'; item: string }
  | { type: 'HIRE'; member: string }
  | { type: 'DISMISS'; index: number }
  | { type: 'EQUIP'; item: string }
  | { type: 'UNEQUIP'; slot: GearSlot }
  | { type: 'REST'; wound?: WoundKind }
  | { type: 'LOTTERY' }
  /** Well rested: on the first page opened after 3+ days away. `date` is the real date of the return. */
  | { type: 'WELCOME_BACK'; date: string }
  /** Open the weekly chest (week = that week's Monday). The desk decides whether it may be opened. */
  | { type: 'OPEN_CHEST'; week: string }
  /** Lucky tuppence keepsake: reroll a pending d20 for free. The desk limits it to once a week. */
  | { type: 'KEEPSAKE_REROLL'; slot: string; today: string }
  /** Choose a cosmetic for this run (null = default). Must be unlocked by days played. */
  | { type: 'SET_STYLE'; category: string; id: string | null }
  /** `today` is the player's local ISO date; the next page must have unlocked by then. */
  | { type: 'NEXT_DAY'; today: string }
  | { type: 'TOGGLE_PARTY_DICE' }
  /** Put the run on the Bookshelf (the desk decides when; see engine/shelf.ts). */
  | { type: 'SHELVE'; why: ShelvedWhy; date: string }
  /** Take a book back down to the desk (the desk checks the campaign limits first). */
  | { type: 'TAKE_DOWN'; date: string }
  /** The closing card of a finished run was shown; starts the week before it moves to the Bookshelf. */
  | { type: 'SEE_CLOSING'; date: string }
  /** Rate the finished campaign, 1–5 stars (can be changed until the run is shelved). */
  | { type: 'RATE'; stars: number }
  | { type: 'LOAD'; state: GameState }
  | { type: 'QUIT' }
  | { type: 'SET_NOTES'; text: string; date?: string }
  | VehicleAction

export function newProgress(day: Day | undefined): DayProgress {
  return {
    steps: (day?.steps ?? []).map(() => null),
    results: (day?.steps ?? []).map(() => null),
    combat: null,
    icons: (day?.icons ?? []).map(() => false),
    rested: false,
    lottery: false,
    canChangeGear: false,
  }
}

export function initialState(seed = 1): GameState {
  return {
    version: 2,
    rng: seed,
    hero: null,
    party: [],
    deck: [],
    partyDice: false,
    dayIndex: 0,
    progress: newProgress(undefined),
    pending: null,
    log: [],
    finished: false,
    campaignId: DEFAULT_CAMPAIGN,
    startDate: campaignEntry(DEFAULT_CAMPAIGN).firstDate,
    journal: [],
  }
}

export function currentDay(s: GameState): Day | undefined {
  return campaignPages(s.campaignId)[s.dayIndex]
}

/** Snapshot of the page just finished, for the Journal. */
function journalEntry(s: GameState): JournalEntry {
  return {
    page: s.dayIndex,
    date: pageDate(campaign(s.campaignId), s.dayIndex, s.startDate),
    lines: s.log.filter((e) => e.day === s.dayIndex).map((e) => e.text).reverse(),
  }
}

export function combatInProgress(s: GameState): boolean {
  return !!s.progress.combat && !s.progress.combat.done
}

export function stepAvailable(s: GameState, step: number): boolean {
  const day = currentDay(s)
  if (!day || s.pending || s.progress.steps[step] !== null) return false
  if (day.anyOrder) return true
  return s.progress.steps.slice(0, step).every((x) => x !== null)
}

/** True when earlier steps must be finished first (ignores pending rolls). */
export function stepLocked(s: GameState, step: number): boolean {
  const day = currentDay(s)
  if (!day || day.anyOrder) return false
  return s.progress.steps.slice(0, step).some((x) => x === null)
}

/** True if this run satisfies a legacy requirement ("mark" or "!mark"). No requirement = always. */
/**
 * The only effects that apply when the hero falls in a fight: legacy marks.
 * A fight lost (or left unfinished) records the lose list's marks; if the last
 * foe fell the same round, the fight was won and only the win list's marks
 * apply, so a chapter always records exactly one mark.
 */
export function fatalFightLegacy(c: { win?: Effect[]; lose?: Effect[] }, won: boolean): Effect[] {
  return ((won ? c.win : c.lose) ?? []).filter((e) => e.type === 'legacy')
}

/** How many of the run's flags and legacy marks start with `prefix` (each counted once). */
export function countWithPrefix(s: Pick<GameState, 'legacy'> & Partial<Pick<GameState, 'flags'>>, prefix: string): number {
  return new Set([...(s.legacy ?? []), ...(s.flags ?? [])].filter((x) => x.startsWith(prefix))).size
}

/**
 * Can an option with this `requires` be chosen? It names a legacy mark or a
 * story flag set earlier in the run, or counts them: `tb_guest_*>=12` is "at
 * least twelve flags starting tb_guest_". `!` in front asks for the opposite.
 */
export function meetsRequirement(s: Pick<GameState, 'legacy'> & Partial<Pick<GameState, 'flags'>>, requires: string | undefined): boolean {
  if (!requires) return true
  const negate = requires.startsWith('!')
  const id = negate ? requires.slice(1) : requires
  const counted = COUNT_REQUIREMENT.exec(id)
  const has = counted ? countWithPrefix(s, counted[1]!) >= Number(counted[2]) : (s.legacy ?? []).includes(id) || (s.flags ?? []).includes(id)
  return negate ? !has : has
}

/** Is this option shown at all? A `hideLocked` option is left out while its requirement isn't met. */
export const optionShown = (s: Pick<GameState, 'legacy'> & Partial<Pick<GameState, 'flags'>>, o: Option): boolean =>
  !o.hideLocked || meetsRequirement(s, o.requires)

type FlagSource = Pick<GameState, 'legacy' | 'flags'> & Partial<Pick<GameState, 'campaignId' | 'journal'>>

/**
 * How a fight page went, from the run's journal: its win or lose line is in
 * that page's entry. Used for runs saved before fight flags were recorded.
 */
function fightOutcomeFromJournal(s: FlagSource, pageId: string): boolean | null {
  if (!s.campaignId || !s.journal) return null
  const pages = campaignPages(s.campaignId)
  const index = pages.findIndex((p) => p.id === pageId)
  const fight = pages[index]?.combat ?? pages[index]?.dogfight
  const entry = s.journal.find((j) => j.page === index)
  if (!fight || !entry) return null
  if (entry.lines.includes(fight.winText)) return true
  if (entry.lines.includes(fight.loseText)) return false
  return null
}

function hasFlag(s: FlagSource, id: string): boolean {
  if ((s.legacy ?? []).includes(id) || (s.flags ?? []).includes(id)) return true
  const fight = /^(won|lost):(.+)$/.exec(id)
  if (!fight || (s.flags ?? []).some((f) => f.endsWith(`:${fight[2]}`) && /^(won|lost):/.test(f))) return false
  const won = fightOutcomeFromJournal(s, fight[2])
  return won !== null && won === (fight[1] === 'won')
}

/** Like meetsRequirement, but a story flag counts as well as a legacy mark (and a fight's outcome can come from the journal). */
export function meetsCondition(s: FlagSource, cond: string | undefined): boolean {
  if (!cond) return true
  const negate = cond.startsWith('!')
  const has = hasFlag(s, negate ? cond.slice(1) : cond)
  return negate ? !has : has
}

/** A whole number of stars a campaign can be rated: 1 to 5. */
export const isStars = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5

/** The flag a fight page records when it is left: `won:<pageId>` or `lost:<pageId>`. */
export const fightFlag = (pageId: string, won: boolean) => `${won ? 'won' : 'lost'}:${pageId}`

/** Every authored outcome line a page can produce (option results, check bands, fight endings). */
function outcomeTexts(day: Day): Set<string> {
  const out = new Set<string>()
  for (const st of day.steps) for (const o of st.options) {
    if (o.result) out.add(o.result)
    for (const b of o.bands ?? []) out.add(b.text)
  }
  for (const f of [day.dogfight, day.combat]) if (f) [f.winText, f.loseText].forEach((t) => out.add(t))
  out.delete('')
  return out
}

/** A check's journal line is `<option>: You rolled N. <text>` (or a natural 1); this is the roll and everything before it. */
const CHECK_PREFIX = /^.*?(?:You rolled -?\d+\.|Natural 1 — automatic failure\.) /s

/**
 * "Last time…": how the previous page ended for this run, i.e. the last
 * story line (not a dice or bookkeeping line) in its journal entry, without
 * a check's option label and roll. Null on the first page, or when that page
 * left no story line.
 */
export function recapFor(s: Pick<GameState, 'campaignId' | 'dayIndex' | 'journal'> & Partial<Pick<GameState, 'flags'>>): string | null {
  const prev = s.journal?.at(-1)
  if (!prev || prev.page !== s.dayIndex - 1) return null
  const day = campaignPages(s.campaignId)[prev.page]
  if (!day) return null
  const texts = outcomeTexts(day)
  for (const line of [...prev.lines].reverse()) {
    const story = line.replace(CHECK_PREFIX, '')
    if (texts.has(story)) return story
  }
  // A hero who fell mid-fight logs neither ending; the fight's flag still says how it went.
  const fight = day.combat ?? day.dogfight
  if (fight && s.flags?.includes(fightFlag(day.id, true))) return fight.winText
  if (fight && s.flags?.includes(fightFlag(day.id, false))) return fight.loseText
  return null
}

/** The opening line for the page in play, chosen from what happened earlier in this run (or null). */
export function openingFor(s: FlagSource, day: Day | undefined): string | null {
  return day?.opening?.find((o) => meetsCondition(s, o.if))?.text ?? null
}

/** The picture for the page in play: the first `imageIf` that fits what happened earlier in this run, else the page's own. */
export function imageFor(s: FlagSource, day: Day): PageImage | undefined {
  return day.imageIf?.find((i) => meetsCondition(s, i.if)) ?? day.image
}

export function stepsDone(s: GameState): boolean {
  return s.progress.steps.every((x) => x !== null)
}

export function canAdvance(s: GameState): boolean {
  const day = currentDay(s)
  if (!day || !s.hero || s.pending) return false
  if (!stepsDone(s)) return false
  if (day.combat && !s.progress.combat?.done) return false
  if (!dogfightDone(s, day)) return false
  return true
}

export function canChangeGear(s: GameState): boolean {
  const acquireOk = rules(s).gearSwap === 'restOrAcquire' && s.progress.canChangeGear
  return !s.pending && !combatInProgress(s) && (s.progress.rested || acquireOk)
}

/**
 * Why gear can't change right now, in words for the player (null when it can).
 * The rules decide when: every ruleset after a rest, and some also on a page
 * where the hero just got new gear.
 */
export function gearLockReason(s: GameState): string | null {
  if (canChangeGear(s)) return null
  if (s.pending) return 'Finish the roll first, then change gear.'
  if (combatInProgress(s)) return "Gear can't change during a fight."
  const day = currentDay(s)
  if (day?.rest && !s.progress.rested) return 'Rest first, then change gear.'
  const when = rules(s).gearSwap === 'restOnly' ? 'Gear only changes on a rest day, after resting.' : 'Gear changes after resting, or on the page where the hero gets new gear.'
  const pages = campaignPages(s.campaignId)
  const next = pages.findIndex((d, i) => i > s.dayIndex && d.rest)
  return next < 0 ? when : `${when} The next rest day is day ${next + 1}.`
}

/** Rounds the current day's fight lasts under this game's ruleset. */
export function maxRounds(s: GameState): number {
  const c = currentDay(s)?.combat
  return c ? combatRounds(c.rounds, c.enemies.length, rules(s).combat.groups) : 0
}

export function pendingSlots(s: GameState): RollSlot[] {
  if (!s.pending) return []
  if (s.pending.type === 'check') return [s.pending.slot]
  if (s.pending.type === 'combat' || s.pending.type === 'dogfight') return s.pending.slots
  return []
}

/** Well rested applies once per return, to a page nothing has been done on yet. */
export function canWelcomeBack(s: GameState, date: string): boolean {
  return !!s.hero && s.welcomedOn !== date && !s.pending && !s.finished && s.progress.steps.every((x) => x === null)
}

/**
 * The dates on which this run completed a page: each journalled page's date,
 * plus the page being played now once it is complete. Catch-up counts; the
 * date is the page's own, not a streak.
 */
export function playedDates(s: GameState): string[] {
  const dates = new Set(s.journal.map((j) => j.date))
  if (s.hero && !s.finished && canAdvance(s)) dates.add(pageDate(campaign(s.campaignId), s.dayIndex, s.startDate))
  return [...dates].sort()
}

// ---------------------------------------------------------------------------

/** Mutable working copy used inside the reducer. */
type Draft = GameState & { hero: Hero }

/** The campaign's enemy health factor (its catalog `enemyHealth`, tuned with the balance sim). */
function healthFactor(s: GameState): number {
  return campaignEntry(s.campaignId)?.enemyHealth ?? DEFAULT_HEALTH_FACTOR
}

function log(s: GameState, text: string) {
  s.log = [{ day: s.dayIndex, text }, ...s.log].slice(0, 300)
}

function findSlot(s: GameState, id: string | undefined): RollSlot | undefined {
  return id ? pendingSlots(s).find((x) => x.id === id) : undefined
}

function checkDeath(s: Draft, rng: Rng) {
  if (s.hero.hp > 0) return
  const { hero, lines } = resolveDeath(s.hero, rng, rules(s).death, rules(s).currencyName)
  s.hero = hero
  lines.forEach((l) => log(s, l))
  if (s.progress.combat && !s.progress.combat.done) {
    s.progress.combat = { ...s.progress.combat, done: true, won: false }
    log(s, 'You wake after the fight has ended. The rest of the day goes on without you.')
  }
  s.pending = null
}

function grantBoon(s: Draft) {
  if (!rules(s).boons) return
  if (s.hero.boon) {
    log(s, 'Natural 20! (You already hold a Boon.)')
  } else {
    s.hero = { ...s.hero, boon: true }
    log(s, 'Natural 20! You gain a Boon: add a d4 to a future d20 roll.')
  }
}

export function applyEffects(s: Draft, effects: Effect[] | undefined, rng: Rng) {
  for (const e of effects ?? []) {
    switch (e.type) {
      case 'damage':
        s.hero = damage(s.hero, e.amount)
        log(s, `You lose ${e.amount} health.`)
        break
      case 'heal':
        s.hero = heal(s.hero, e.amount)
        log(s, `You recover ${e.amount} health.`)
        break
      case 'glint':
        s.hero = { ...s.hero, glint: Math.max(0, s.hero.glint + e.amount) }
        log(s, e.amount >= 0 ? `You gain ${e.amount} ${rules(s).currencyName}.` : `You lose ${-e.amount} ${rules(s).currencyName}.`)
        break
      case 'virtue':
        s.hero = { ...s.hero, virtue: clampVirtue(s.hero.virtue + e.amount) }
        log(s, `Virtue ${e.amount >= 0 ? '+' : ''}${e.amount}.`)
        break
      case 'item': {
        const it = item(e.id)
        // Luck tokens stop at what you can carry; the rest are politely refused.
        const qty = it.kind === 'reroll' ? Math.min(e.qty ?? 1, it.carry - itemCount(s.hero, e.id)) : (e.qty ?? 1)
        if (qty <= 0) {
          log(s, `Your pockets are full: you can't carry another ${it.name}.`)
          break
        }
        s.hero = addItem(s.hero, e.id, qty)
        if (item(e.id).kind === 'gear') s.progress.canChangeGear = true
        log(s, `You receive ${qty > 1 ? `${qty}× ` : ''}${item(e.id).name}.`)
        break
      }
      case 'condition':
        s.hero = {
          ...s.hero,
          poisoned: e.poisoned ?? s.hero.poisoned,
          cursed: e.cursed ?? s.hero.cursed,
        }
        if (e.poisoned) log(s, `You are ${rules(s).conditions.a.label} (${rules(s).conditions.a.text}).`)
        if (e.cursed) log(s, `You are ${rules(s).conditions.b.label} (${rules(s).conditions.b.text}).`)
        break
      case 'pageBonus':
        s.hero = {
          ...s.hero,
          pageBonus: { ...s.hero.pageBonus, [e.stat]: (s.hero.pageBonus[e.stat] ?? 0) + e.amount },
        }
        log(s, `+${e.amount} ${e.stat === 'roll' ? 'to all rolls' : e.stat} for the rest of today.`)
        break
      case 'travel': {
        const { eaten, missing } = travel(e.rations, itemCount(s.hero, 'ration'))
        s.hero = addItem(s.hero, 'ration', -eaten)
        log(s, `You travel, eating ${eaten} ration${eaten === 1 ? '' : 's'}.`)
        if (missing > 0) {
          s.hero = damage(s.hero, missing * rules(s).rationPenalty)
          log(s, `You go hungry: −${missing * rules(s).rationPenalty} health for missing rations.`)
        }
        break
      }
      case 'levelUp': {
        const spec = heroDef(s.hero.defId).levels[s.hero.level + 1]
        if (!spec) break
        s.hero = growPools(levelUp(s.hero, spec), spec.pools)
        log(s, `Level up! ${s.hero.name} is now level ${s.hero.level} (+${spec.maxHp} max health).`)
        if (spec.ability) log(s, `New ability: ${ability(spec.ability).name}.`)
        break
      }
      case 'boon':
        grantBoon(s)
        break
      case 'setHero': {
        const next = createHero(heroDef(e.heroId))
        const carry = e.carry ?? []
        s.hero = {
          ...next,
          glint: carry.includes('glint') ? s.hero.glint : next.glint,
          inventory: carry.includes('inventory') ? s.hero.inventory : next.inventory,
          gear: carry.includes('gear') ? s.hero.gear : next.gear,
        }
        log(s, `You now play as ${next.name}, ${next.title}.`)
        break
      }
      case 'ship':
        applyShipEffect(s, e, { log, applyEffects, checkDeath })
        break
      case 'flag': {
        const flags = s.flags ?? []
        if (!flags.includes(e.id)) s.flags = [...flags, e.id]
        break
      }
      case 'legacy': {
        const marks = s.legacy ?? []
        if (!marks.includes(e.id)) {
          s.legacy = [...marks, e.id]
          const def = campaign(s.campaignId).legacy?.find((l) => l.id === e.id)
          if (def) log(s, `Legacy earned: ${def.name}.`)
        }
        break
      }
    }
  }
  checkDeath(s, rng)
}

// ---------------------------------------------------------------------------

export function reduce(state: GameState, action: Action, injected?: Rng): GameState {
  if (action.type === 'LOAD') return action.state
  if (action.type === 'QUIT') return initialState(state.rng)
  // Books are read-only: nothing changes on a shelved run except taking it back down.
  if (state.shelved) {
    if (action.type !== 'TAKE_DOWN' || !canTakeDown(state, action.date)) return state
    const { shelved: _gone, ...rest } = state
    return rest
  }
  if (action.type === 'SHELVE') return action.why === 'finished' && !state.finished ? state : { ...state, shelved: { on: action.date, why: action.why } }
  if (action.type === 'SEE_CLOSING') return state.finished && !state.closingSeen ? { ...state, closingSeen: action.date } : state
  if (action.type === 'RATE') return state.finished && isStars(action.stars) && state.rating !== action.stars ? { ...state, rating: action.stars } : state
  if (action.type === 'TAKE_DOWN') return state
  // Notes are the player's own and can be edited on any date, so skip the page rules.
  if (action.type === 'SET_NOTES') {
    const dates = state.noteDates ?? []
    const noteDates = action.date && !dates.includes(action.date) ? [...dates, action.date].sort() : dates
    return { ...state, notes: action.text.slice(0, NOTES_MAX), noteDates }
  }

  // Looks are the player's choice and can change any time, but only among unlocked ones.
  if (action.type === 'SET_STYLE') {
    const style = { ...(state.style ?? {}) }
    if (action.id === null) delete style[action.category]
    else if (stylesUnlocked(state.campaignId, playedDates(state).length).some((x) => x.id === action.id && x.category === action.category)) style[action.category] = action.id
    else return state
    return { ...state, style }
  }

  const rng = injected ?? makeRng(state.rng)
  const s = structuredClone(state)

  if (action.type === 'NEW_GAME') {
    const fresh = initialState(action.seed)
    fresh.campaignId = action.campaignId ?? fresh.campaignId
    fresh.startDate = action.startDate ?? campaignEntry(fresh.campaignId).firstDate
    fresh.rulesetId = campaign(fresh.campaignId).rulesetId
    const camp = campaign(fresh.campaignId)
    const heroId = camp.startHero ?? action.heroId
    if (!heroId) throw new Error('NEW_GAME needs a hero for this campaign')
    const def = heroDef(heroId)
    const r = injected ?? makeRng(action.seed)
    fresh.hero = createHero(def)
    fresh.hero.inventory = { ...(camp.startItems ?? { ration: 2, mendwater: 1 }) }
    fresh.deck = shuffle(freshDeck(), r)
    fresh.progress = newProgress(campaignPages(fresh.campaignId)[0])
    log(fresh, `${def.name}, ${def.title}, begins the journey.`)
    fresh.rng = r.state()
    return fresh
  }

  if (!s.hero) return state
  const d = s as Draft
  const day = currentDay(s)
  if (!day && action.type !== 'TOGGLE_PARTY_DICE') return state

  const changed = step(d, day!, action, rng)
  if (!changed) return state
  d.rng = rng.state()
  return d
}

/** Returns false when the action isn't legal right now (state is left untouched). */
function step(s: Draft, day: Day, action: Action, rng: Rng): boolean {
  const vehicle = stepVehicle(s, day, action, rng, { log, applyEffects, checkDeath })
  if (vehicle !== undefined) return vehicle
  switch (action.type) {
    case 'CHOOSE': {
      if (!stepAvailable(s, action.step)) return false
      const opt = day.steps[action.step]?.options[action.option]
      if (!opt || !meetsRequirement(s, opt.requires)) return false
      if (opt.check) {
        const mods: Mod[] = checkMods(s.hero, opt.check)
        s.pending = {
          type: 'check',
          step: action.step,
          option: action.option,
          slot: makeSlot(rng, 'check', opt.label, 'check', 20, mods),
        }
      } else {
        s.progress.steps[action.step] = action.option
        s.progress.results[action.step] = opt.result ?? null
        if (opt.result) log(s, opt.result)
        applyEffects(s, opt.effects, rng)
      }
      return true
    }

    case 'USE_ABILITY': {
      if (!s.hero.abilities.includes(action.ability)) return false
      const a = ability(action.ability)
      if (usesLeft(s.hero, a) <= 0) return false
      if (a.kind === 'passive') return false
      if (!canPay(s.hero, a)) return false
      if (a.kind === 'heal') {
        if (s.pending) return false
        const amt = rng.int(a.die) + a.bonus
        s.hero = heal(pay(markUsed(s.hero, a), a), amt)
        log(s, `${a.name}: you recover ${amt} health.`)
        return true
      }
      const slot = findSlot(s, action.slot)
      if (!slot) return false
      if (a.kind === 'reroll') {
        if (!isD20(slot)) return false
        const before = slot.natural
        slot.natural = rng.int(slot.die)
        log(s, `${a.name}: rerolled ${slot.label} (${before} → ${slot.natural}).`)
      } else {
        if (!a.slots.includes(slot.kind)) return false
        const v = rng.int(a.die)
        slot.mods.push({ label: a.name, value: v })
        log(s, `${a.name}: +${v} to ${slot.label}.`)
      }
      s.hero = pay(markUsed(s.hero, a), a)
      return true
    }

    case 'USE_BOON': {
      const slot = findSlot(s, action.slot)
      if (!slot || !s.hero.boon || !isD20(slot) || !rules(s).boons) return false
      const v = rng.int(4)
      slot.mods.push({ label: 'Boon', value: v })
      s.hero = { ...s.hero, boon: false }
      log(s, `Boon spent: +${v} to ${slot.label}.`)
      return true
    }

    case 'USE_ITEM': {
      if (itemCount(s.hero, action.item) <= 0) return false
      const it = item(action.item)
      switch (it.kind) {
        case 'heal': {
          // Healing draughts only at the start or end of a page, never mid-combat.
          if (s.pending || combatInProgress(s)) return false
          const amt = rng.int(it.die) + it.bonus
          s.hero = heal(addItem(s.hero, it.id, -1), amt)
          log(s, `${it.name}: you recover ${amt} health.`)
          return true
        }
        case 'slotDie': {
          const slot = findSlot(s, action.slot)
          if (!slot || !it.slots.includes(slot.kind)) return false
          const v = rng.int(it.die)
          slot.mods.push({ label: it.name, value: v })
          s.hero = addItem(s.hero, it.id, -1)
          log(s, `${it.name}: +${v} to ${slot.label}.`)
          return true
        }
        case 'pageBonus':
          if (s.pending) return false
          s.hero = addItem(s.hero, it.id, -1)
          applyEffects(s, [{ type: 'pageBonus', stat: it.stat, amount: it.die ? rng.int(it.die) : it.amount }], rng)
          return true
        case 'reroll': {
          const slot = findSlot(s, action.slot)
          if (!slot || !isD20(slot)) return false
          const before = slot.natural
          slot.natural = rng.int(slot.die)
          s.hero = addItem(s.hero, it.id, -1)
          log(s, `${it.name}: rerolled ${slot.label} (${before} → ${slot.natural}).`)
          return true
        }
        case 'boon':
          if (s.hero.boon || !rules(s).boons) return false
          s.hero = addItem(s.hero, it.id, -1)
          grantBoon(s)
          return true
        case 'cure':
          if (s.hero.wounds.length === 0) return false
          s.hero = { ...addItem(s.hero, it.id, -1), wounds: s.hero.wounds.slice(1) }
          s.hero = { ...s.hero, hp: Math.min(s.hero.hp, maxHp(s.hero)) }
          log(s, `${it.name}: a Wound is healed.`)
          return true
        default:
          return false
      }
    }

    case 'CALL_MEMBER': {
      const p = s.party[action.index]
      if (!p || p.usedPage || p.hp <= 0) return false
      const def = member(p.defId)
      if (isFollower(def)) return false
      let act
      if (s.partyDice) {
        act = activateWithDice(def, rng)
      } else {
        const drawn = drawCard(s.deck, rng)
        s.deck = drawn.deck
        act = activateWithCard(def, drawn.card)
      }
      const slot = findSlot(s, action.slot)
      const parts: string[] = [`${def.name} ${act.description}`]
      for (const ab of act.triggered) {
        if (ab.effect.type === 'heal') {
          s.hero = heal(s.hero, ab.effect.amount)
          parts.push(`${ab.name}: you recover ${ab.effect.amount} health`)
        } else if (slot && ab.effect.slots.includes(slot.kind)) {
          slot.mods.push({ label: ab.name, value: ab.effect.amount })
          parts.push(`${ab.name}: +${ab.effect.amount} to ${slot.label}`)
        } else {
          parts.push(`${ab.name} triggered, but there was no matching roll`)
        }
      }
      if (act.triggered.length === 0) parts.push('nothing happens')
      let hp = p.hp
      if (act.hurt) {
        hp -= 1
        parts.push(`${def.name} is hurt (−1 health)`)
      }
      if (hp <= 0) {
        s.party = s.party.filter((_, i) => i !== action.index)
        parts.push(`${def.name} has fallen and leaves your party`)
      } else {
        s.party[action.index] = { ...p, hp, usedPage: true }
      }
      log(s, parts.join('; ') + '.')
      return true
    }

    case 'CONFIRM': {
      const pend = s.pending
      if (!pend) return false
      if (pend.type === 'check') {
        const opt = day.steps[pend.step].options[pend.option]
        const total = slotTotal(pend.slot)
        const nat1 = rules(s).boons && isNat1(pend.slot)
        const band = pickBand(opt.bands ?? [{ text: '' }], total, nat1)
        const prefix = nat1 ? 'Natural 1 — automatic failure.' : `You rolled ${total}.`
        s.progress.steps[pend.step] = pend.option
        s.progress.results[pend.step] = `${prefix} ${band.text}`
        s.pending = null
        log(s, `${opt.label}: ${prefix} ${band.text}`)
        if (isNat20(pend.slot)) grantBoon(s)
        applyEffects(s, band.effects, rng)
        return true
      }
      if (pend.type === 'combat') {
        const c = day.combat!
        const r = rules(s)
        const rounds = combatRounds(c.rounds, c.enemies.length, r.combat.groups)
        const staticDefense = r.combat.defense === 'static' ? 10 + stat(s.hero, 'def') : undefined
        const res = resolveRound(s.progress.combat!, pend.slots, rounds, { boons: r.boons, staticDefense })
        const foesBefore = s.progress.combat!.enemies
        if (pend.slots.some((x) => x.id.endsWith(':atk') || x.id.endsWith(':def') ? isNat1(x) : false)) s.progress.nat1 = true
        s.pending = null
        s.progress.combat = res.combat
        res.lines.forEach((l) => log(s, l))
        // Everything logged from here on is the fight's aftermath, kept on the fight once it ends.
        const roundEnd = s.log[0]
        if (res.boon) grantBoon(s)
        if (res.damageTaken > 0) s.hero = damage(s.hero, res.damageTaken)
        const died = s.hero.hp <= 0
        checkDeath(s, rng)
        // Dying already ends the fight; don't also apply the win/lose outcome,
        // except its legacy marks: falling to a chapter's boss still loses the chapter.
        // If the last foe fell the same round the hero did, the fight was won:
        // only the win list's marks apply, so a chapter records exactly one mark.
        if (died) applyEffects(s, fatalFightLegacy(c, s.progress.combat.won), rng)
        if (s.progress.combat.done && !died) {
          if (s.progress.combat.won) {
            if (s.progress.nat1) addFeat(s, FEAT_NAT1_WON)
            // The final blow: a natural 20 attack that felled the last foe of a boss fight.
            const felled = (i: number) => !foesBefore[i].defeated && s.progress.combat!.enemies[i].defeated
            const crit = pend.slots.some((x) => x.id.endsWith(':atk') && isNat20(x) && felled(Number(x.id.split(':')[0])))
            if (crit && isBossPage(campaign(s.campaignId), s.dayIndex)) addFeat(s, FEAT_BOSS_CRIT)
            log(s, c.winText)
            applyEffects(s, c.win, rng)
          } else {
            log(s, c.loseText)
            applyEffects(s, c.lose, rng)
          }
        }
        if (s.progress.combat?.done) {
          const at = s.log.indexOf(roundEnd)
          const outcome = s.log.slice(0, at < 0 ? s.log.length : at).map((e) => e.text).reverse()
          s.progress.combat = { ...s.progress.combat, outcome }
        }
        return true
      }
      return false
    }

    case 'ROLL_ROUND': {
      if (!day.combat || s.pending || !stepsDone(s)) return false
      if (!s.progress.combat) {
        s.progress.combat = startCombat(day.combat.enemies, healthFactor(s))
        log(s, day.combat.intro)
      }
      if (s.progress.combat.done) return false
      s.pending = { type: 'combat', slots: rollRound(s.hero, s.progress.combat, rng, { staticDefense: rules(s).combat.defense === 'static' }) }
      return true
    }

    case 'ICON': {
      const icon = day.icons?.[action.index]
      if (!icon || s.progress.icons[action.index] || s.pending) return false
      if (icon.kind === 'pickpocket') {
        if (rules(s).pickpocket === 'abilityOnly' && !s.hero.abilities.includes('pickpocket')) return false
        s.pending = { type: 'pickpocket', icon: action.index, amount: rng.int(4) }
        return true
      }
      if (!rules(s).lootIcons) return false
      const table = campaign(s.campaignId).lootTable ?? LOOT_TABLE
      const id = table[rng.int(table.length) - 1]
      s.progress.icons[action.index] = true
      s.hero = addItem(s.hero, id)
      log(s, `Hidden cache! You find ${item(id).name}.`)
      return true
    }

    case 'PICKPOCKET': {
      const pend = s.pending
      if (pend?.type !== 'pickpocket') return false
      s.pending = null
      s.progress.icons[pend.icon] = true
      if (!action.take) {
        log(s, 'You leave the purse alone.')
        return true
      }
      s.hero = { ...s.hero, glint: s.hero.glint + pend.amount }
      log(s, `You lift ${pend.amount} ${rules(s).currencyName} from an unattended purse.`)
      if (pend.amount === 4) applyEffects(s, [{ type: 'virtue', amount: -1 }], rng)
      return true
    }

    case 'BUY': {
      const offer = day.shop?.items.find((x) => x.id === action.item)
      if (!offer || s.hero.glint < offer.price || s.pending) return false
      const bought = item(offer.id)
      if (bought.kind === 'upgrade' && itemCount(s.hero, offer.id) >= bought.stackMax) return false
      if (bought.kind === 'reroll' && itemCount(s.hero, offer.id) >= bought.carry) return false
      s.hero = addItem({ ...s.hero, glint: s.hero.glint - offer.price }, offer.id)
      if (item(offer.id).kind === 'gear') s.progress.canChangeGear = true
      log(s, `Bought ${item(offer.id).name} for ${offer.price} ${rules(s).currencyName}.`)
      return true
    }

    case 'SELL': {
      const offer = day.shop?.items.find((x) => x.id === action.item)
      if (!offer || itemCount(s.hero, action.item) <= 0 || s.pending) return false
      const price = sellPrice(offer.price, rules(s).shop.sellRate)
      s.hero = addItem({ ...s.hero, glint: s.hero.glint + price }, offer.id, -1)
      log(s, `Sold ${item(offer.id).name} for ${price} ${rules(s).currencyName}.`)
      return true
    }

    case 'HIRE': {
      if (!day.shop?.hires?.includes(action.member) || s.pending) return false
      const def = member(action.member)
      if (s.hero.glint < def.fee || !canHire(s.party, def)) return false
      if (s.party.some((p) => p.defId === def.id)) return false
      if (isFollower(def)) {
        const hired = hireFollower(s.hero, s.party, def)
        s.hero = hired.hero
        s.party = hired.party
      } else {
        s.hero = { ...s.hero, glint: s.hero.glint - def.fee }
        s.party = [...s.party, { defId: def.id, hp: def.maxHp, usedPage: false }]
      }
      log(s, `${def.name} joins your party (${def.fee} ${rules(s).currencyName}).`)
      return true
    }

    case 'DISMISS': {
      if (!s.progress.rested || !s.party[action.index]) return false
      log(s, `${member(s.party[action.index].defId).name} leaves your party.`)
      s.hero = releaseFollower(s.hero, s.party[action.index])
      s.party = s.party.filter((_, i) => i !== action.index)
      return true
    }

    case 'EQUIP': {
      const it = item(action.item)
      if (it.kind !== 'gear' || !canChangeGear(s) || itemCount(s.hero, it.id) <= 0) return false
      let hero = addItem(s.hero, it.id, -1)
      const old = hero.gear[it.slot]
      if (old) hero = addItem(hero, old)
      hero = { ...hero, gear: { ...hero.gear, [it.slot]: it.id } }
      s.hero = { ...hero, hp: Math.min(hero.hp, maxHp(hero)) }
      log(s, `Equipped ${it.name}.`)
      return true
    }

    case 'UNEQUIP': {
      const id = s.hero.gear[action.slot]
      if (!id || !canChangeGear(s)) return false
      const gear = { ...s.hero.gear }
      delete gear[action.slot]
      const hero = addItem({ ...s.hero, gear }, id)
      s.hero = { ...hero, hp: Math.min(hero.hp, maxHp(hero)) }
      log(s, `Unequipped ${item(id).name}.`)
      return true
    }

    case 'REST': {
      if (!day.rest || s.progress.rested || s.pending) return false
      const labels: [string, string] = [rules(s).conditions.a.label, rules(s).conditions.b.label]
      const r = rest(s.hero, s.party, action.wound, labels)
      s.hero = r.hero
      s.party = r.party
      s.progress.rested = true
      r.lines.forEach((l) => log(s, l))
      s.hero = refillPools(s.hero, rules(s).pools)
      const upkeep = payUpkeep(s.hero, s.party, rules(s).currencyName)
      s.hero = upkeep.hero
      s.party = upkeep.party
      upkeep.lines.forEach((l) => log(s, l))
      return true
    }

    case 'LOTTERY': {
      if (!isLotteryPage(campaign(s.campaignId), s.dayIndex, s.startDate) || s.progress.lottery || s.pending) return false
      const { roll, amount } = lottery(rng)
      s.progress.lottery = true
      s.progress.lotteryResult = { roll, amount }
      if (amount < 0) s.lotteryLosses = (s.lotteryLosses ?? 0) + 1
      s.hero = { ...s.hero, glint: Math.max(0, s.hero.glint + amount) }
      log(s, `Sunday lottery: rolled ${roll}. You ${amount >= 0 ? 'win' : 'lose'} ${Math.abs(amount)} ${rules(s).currencyName}.`)
      return true
    }

    case 'WELCOME_BACK': {
      if (!canWelcomeBack(s, action.date)) return false
      s.welcomedOn = action.date
      if (!rules(s).boons) {
        // Rulesets without Boons get a small bonus to every roll for the page instead.
        log(s, 'Well rested: the page kept your place while you were away. +1 to all rolls for the rest of today.')
        applyEffects(s, [{ type: 'pageBonus', stat: 'roll', amount: 1 }], rng)
      } else if (s.hero.boon) {
        log(s, 'Well rested: the page kept your place while you were away. (You already hold a Boon.)')
      } else {
        s.hero = { ...s.hero, boon: true }
        log(s, 'Well rested: the page kept your place while you were away. You gain a Boon: add a d4 to a future d20 roll.')
      }
      return true
    }

    case 'OPEN_CHEST': {
      if ((s.chestWeeks ?? []).includes(action.week) || s.pending) return false
      const loot = chestLoot(s.campaignId)
      s.chestWeeks = [...(s.chestWeeks ?? []), action.week]
      s.hero = addItem({ ...s.hero, glint: s.hero.glint + loot.currency }, loot.itemId)
      log(s, `The week's chest: ${loot.currency} ${rules(s).currencyName} and ${item(loot.itemId).name}.`)
      return true
    }

    case 'KEEPSAKE_REROLL': {
      const week = weekStart(action.today)
      if (!hasRerollKeepsake(s.campaignId, playedDates(s).length) || s.perkWeek === week) return false
      const slot = findSlot(s, action.slot)
      if (!slot || !isD20(slot)) return false
      s.perkWeek = week
      const before = slot.natural
      slot.natural = rng.int(slot.die)
      log(s, `Keepsake: rerolled ${slot.label} (${before} → ${slot.natural}).`)
      return true
    }

    case 'NEXT_DAY': {
      if (!canAdvance(s)) return false
      const camp = campaign(s.campaignId)
      const pages = camp.pages
      const total = pageTotal(camp, s.startDate)
      // Future pages stay locked until their real date in the play year.
      if (s.dayIndex + 1 < total && !isPageUnlocked(camp, s.dayIndex + 1, s.startDate, action.today)) return false
      s.journal = [...(s.journal ?? []), journalEntry(s)]
      // Remember how this page's fight (or dogfight) went, for later openings.
      const fought = s.progress.combat ?? s.progress.dogfight
      if (fought) s.flags = [...(s.flags ?? []), fightFlag(pages[s.dayIndex].id, fought.won)]
      s.dayIndex += 1
      s.hero = { ...s.hero, usedPage: {}, pageBonus: {} }
      s.party = s.party.map((p) => ({ ...p, usedPage: false }))
      s.progress = newProgress(s.dayIndex < total ? pages[s.dayIndex] : undefined)
      if (s.dayIndex >= total) {
        s.finished = true
        log(s, 'The first chapter of your story is complete.')
        return true
      }
      if (s.hero.poisoned) {
        s.hero = damage(s.hero, 1)
        log(s, `${rules(s).conditions.a.label}: −1 health.`)
        checkDeath(s, rng)
      }
      return true
    }

    case 'TOGGLE_PARTY_DICE':
      s.partyDice = !s.partyDice
      return true

    default:
      return false
  }
}

