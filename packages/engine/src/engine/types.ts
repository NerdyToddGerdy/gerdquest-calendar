// Core type definitions for the GerdQuest Calendar rules engine.

export type Trait = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
export const TRAITS: Trait[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
export const TRAIT_NAMES: Record<Trait, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intellect',
  wis: 'Wisdom',
  cha: 'Charisma',
}

/** Anything that can receive a numeric modifier. `roll` = every d20 roll. */
export type StatKey = Trait | 'atk' | 'def' | 'dmg' | 'maxHp' | 'roll'

export type GearSlot = 'head' | 'body' | 'hands' | 'feet' | 'trinket'

/** The kind of roll a slot represents. */
export type SlotKind = 'check' | 'attack' | 'damage' | 'defense' | 'aim' | 'evasion'
export const D20_KINDS: SlotKind[] = ['check', 'attack', 'defense']

// ---------- Abilities ----------

interface AbilityBase {
  id: string
  name: string
  text: string
}
export type AbilityDef = AbilityBase &
  (
    | { kind: 'passive'; bonus: number; tags: string[] }
    | { kind: 'reroll'; per: 'page' | 'rest'; uses: number }
    | { kind: 'addDie'; per: 'page' | 'rest'; uses: number; die: number; slots: SlotKind[] }
    | { kind: 'heal'; per: 'page' | 'rest'; uses: number; die: number; bonus: number }
  )

// ---------- Items ----------

interface ItemBase {
  id: string
  name: string
  text: string
  price: number
}
export type ItemDef = ItemBase &
  (
    | { kind: 'heal'; die: number; bonus: number }
    | { kind: 'slotDie'; die: number; slots: SlotKind[] }
    | { kind: 'pageBonus'; stat: StatKey; amount: number; die?: number }
    | { kind: 'boon' }
    /** A carried luck token: spend one to reroll a d20 you can see. You can't hold more than `carry`. */
    | { kind: 'reroll'; carry: number }
    | { kind: 'ration' }
    | { kind: 'cure' }
    | { kind: 'gear'; slot: GearSlot; bonus: Partial<Record<StatKey, number>>; magical?: boolean }
    | { kind: 'upgrade'; bonus: Partial<Record<StatKey, number>>; stackMax: number; tags?: string[] }
  )

// ---------- Heroes ----------

export interface LevelSpec {
  maxHp: number
  atk?: number
  def?: number
  dmgDie?: number
  traits?: Partial<Record<Trait, number>>
  ability?: string
}

export interface HeroDef {
  id: string
  name: string
  title: string
  blurb: string
  color: string
  traits: Record<Trait, number>
  maxHp: number
  atk: number
  def: number
  dmgDie: number
  weapon: string
  glint: number
  abilities: string[]
  levels: Record<number, LevelSpec>
}

export type WoundKind = Trait | 'maxHp' | 'def' | 'atk' | 'dmg'

export interface Hero {
  defId: string
  name: string
  title: string
  weapon: string
  level: number
  traits: Record<Trait, number>
  atk: number
  def: number
  dmgDie: number
  baseMaxHp: number
  hp: number
  virtue: number
  glint: number
  boon: boolean
  abilities: string[]
  usedRest: Record<string, number>
  usedPage: Record<string, number>
  inventory: Record<string, number>
  gear: Partial<Record<GearSlot, string>>
  wounds: WoundKind[]
  poisoned: boolean
  cursed: boolean
  pageBonus: Partial<Record<StatKey, number>>
}

// ---------- Party ----------

export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades'
export interface Card {
  suit: Suit | 'joker'
  /** 1 (ace) – 13 (king); jokers use 0. */
  rank: number
  color: 'red' | 'black'
}

export type MemberEffect =
  | { type: 'slotBonus'; slots: SlotKind[]; amount: number }
  | { type: 'heal'; amount: number }

export interface MemberAbility {
  name: string
  suits: Suit[]
  target: number
  effect: MemberEffect
}

export interface MemberDef {
  id: string
  name: string
  kind: 'critter' | 'bug'
  maxHp: number
  fee: number
  text: string
  abilities: MemberAbility[]
}

export interface PartyMember {
  defId: string
  hp: number
  usedPage: boolean
}

// ---------- Content: days, enemies ----------

export interface EnemyDef {
  id: string
  name: string
  text: string
  /** Attack total needed to hit it. */
  ac: number
  /** How tough it is: its health is this times HEALTH_PER_TOUGHNESS unless `health` says otherwise. */
  toughness: number
  /** Its health, worn down by every hit that lands (default: from toughness, see enemyHealth). */
  health?: number
  /** Defense total needed to halve its damage. */
  hits: number
  dmg: number
}

export type Effect =
  | { type: 'damage'; amount: number }
  | { type: 'heal'; amount: number }
  | { type: 'glint'; amount: number }
  | { type: 'virtue'; amount: number }
  | { type: 'item'; id: string; qty?: number }
  | { type: 'condition'; poisoned?: boolean; cursed?: boolean }
  | { type: 'pageBonus'; stat: StatKey; amount: number }
  | { type: 'travel'; rations: number }
  | { type: 'levelUp' }
  | { type: 'boon' }
  /**
   * Hand play to another hero (prologues, hero-trial weeks, the final pick).
   * `carry` keeps those parts of the current hero; everything else starts fresh.
   */
  | { type: 'setHero'; heroId: string; carry?: ('glint' | 'inventory' | 'gear')[] }
  /** Vehicles: `give` a ship, add Ship Parts, or repair every compartment by `repair`. */
  | { type: 'ship'; give?: string; parts?: number; repair?: number }
  /** Record a legacy mark (a chapter's lasting outcome); later options can require it. */
  | { type: 'legacy'; id: string }
  /**
   * Record a story flag: a small, run-only fact ("took the coal-mine path")
   * that later page openings can react to. Not shown anywhere and not a legacy.
   */
  | { type: 'flag'; id: string }

export interface Check {
  trait: Trait
  /** Passive abilities with a matching tag apply automatically. */
  tags?: string[]
}

export interface Band {
  min?: number
  max?: number
  text: string
  effects?: Effect[]
}

export interface Option {
  label: string
  check?: Check
  bands?: Band[]
  /** For options without a check. */
  result?: string
  effects?: Effect[]
  /**
   * A place on the page's picture (percent from the left and top). Options with
   * one show as pins on the picture as well as buttons, so a page can be a map
   * to pick a destination from (pack format 4).
   */
  at?: MapSpot
}

/** Where a map choice sits on the page's picture, in percent. */
export interface MapSpot {
  x: number
  y: number
}

export interface Step {
  title?: string
  /** One option = do it. Several = pick one. */
  options: Option[]
}

export type ClassicScene = 'harbor' | 'tower' | 'cellar' | 'depths' | 'seacave' | 'inn' | 'station' | 'bridge' | 'space' | 'wreck'

/** Backgrounds drawn for the Ember Road campaign (see src/ui/scenes/emberroad.tsx). */
export const EMBER_SCENES = [
  'er_road', 'er_stone', 'er_stonelit', 'er_pines', 'er_river', 'er_mere', 'er_pass', 'er_village', 'er_tavern',
  'er_tourney', 'er_abbey', 'er_siege', 'er_camp', 'er_cave', 'er_crown', 'er_blizzard', 'er_forge', 'er_ashflats',
] as const
export type EmberScene = (typeof EMBER_SCENES)[number]

/** Backgrounds drawn for The Starwake (see src/ui/scenes/starwake.tsx). */
export const STARWAKE_SCENES = [
  'sw_quay', 'sw_observatory', 'sw_deck', 'sw_storm', 'sw_saltpan', 'sw_hanging', 'sw_marsh', 'sw_calm',
  'sw_monastery', 'sw_deep', 'sw_orrery', 'sw_rim', 'sw_tavern', 'sw_isle', 'sw_cave', 'sw_skysea', 'sw_stair', 'sw_summit',
] as const
export type StarwakeScene = (typeof STARWAKE_SCENES)[number]

/** Backgrounds drawn for The Verdant Accord (see src/ui/scenes/verdant.tsx). */
export const VERDANT_SCENES = [
  'va_road', 'va_camp', 'va_forest', 'va_ford', 'va_bridge', 'va_town', 'va_city', 'va_market', 'va_tavern',
  'va_mill', 'va_sewer', 'va_chapel', 'va_fair', 'va_manor', 'va_clock',
  'va_blaze', 'va_sea', 'va_storm', 'va_isle', 'va_temple', 'va_lava', 'va_peak', 'va_mine',
] as const
export type VerdantScene = (typeof VERDANT_SCENES)[number]

/** Backgrounds drawn for Saving Santa, the December advent campaign (see src/ui/scenes/santa.tsx). */
export const SANTA_SCENES = ['ss_village', 'ss_snowwood', 'ss_workshop', 'ss_cocoa', 'ss_frozenlake', 'ss_belltower', 'ss_aurora', 'ss_palace'] as const
export type SantaScene = (typeof SANTA_SCENES)[number]

/** Backgrounds drawn for The Stopped Year, the January campaign (see src/ui/scenes/newyear.tsx). */
export const NEWYEAR_SCENES = ['jy_town', 'jy_clockworks', 'jy_orchard', 'jy_moonhills', 'jy_inn', 'jy_hall', 'jy_door', 'jy_dawn'] as const
export type NewYearScene = (typeof NEWYEAR_SCENES)[number]

/** Backgrounds drawn for Letters Before the Thaw, the February campaign (see src/ui/scenes/thaw.tsx). */
export const THAW_SCENES = ['lt_postoffice', 'lt_village', 'lt_bridge', 'lt_mill', 'lt_candlewood', 'lt_inn', 'lt_cottage', 'lt_pass', 'lt_gate', 'lt_dawn'] as const
export type ThawScene = (typeof THAW_SCENES)[number]

/** Backgrounds drawn for The Bottled Wind, the March campaign (see src/ui/scenes/bottledwind.tsx). */
export const BOTTLEDWIND_SCENES = ['mw_town', 'mw_meadow', 'mw_mill', 'mw_river', 'mw_downs', 'mw_wood', 'mw_glass', 'mw_orchard', 'mw_cellar', 'mw_festival'] as const
export type BottledWindScene = (typeof BOTTLEDWIND_SCENES)[number]

export type Scene = ClassicScene | EmberScene | StarwakeScene | VerdantScene | SantaScene | NewYearScene | ThawScene | BottledWindScene

export interface HiddenIcon {
  kind: 'pickpocket' | 'loot'
  /** Percent position within the scene art. */
  x: number
  y: number
}

export interface Day {
  id: string
  title: string
  scene: Scene
  text: string
  note?: string
  steps: Step[]
  /** Steps may be done in any order (exploration days). */
  anyOrder?: boolean
  combat?: Fight & { enemies: string[] }
  icons?: HiddenIcon[]
  shop?: { items: { id: string; price: number }[]; hires?: string[] }
  rest?: boolean
}

/** What every fight on a page has, ground combat or dogfight: who it's against is added by each. */
export interface Fight {
  /** Rounds the hero has to win in. */
  rounds: number
  intro: string
  winText: string
  loseText: string
  win?: Effect[]
  lose?: Effect[]
}

// ---------- Runtime state ----------

export interface Mod {
  label: string
  value: number
}

export interface RollSlot {
  id: string
  label: string
  kind: SlotKind
  die: number
  natural: number
  mods: Mod[]
}

export type Pending =
  | { type: 'check'; step: number; option: number; slot: RollSlot }
  | { type: 'combat'; slots: RollSlot[] }
  | { type: 'pickpocket'; icon: number; amount: number }
  | { type: 'dogfight'; slots: RollSlot[] }

export interface CombatState {
  /** `hp` of `max`: health left (both absent in saves from before enemies had health: full). */
  enemies: { defId: string; defeated: boolean; hp?: number; max?: number }[]
  round: number
  done: boolean
  won: boolean
  /** Once the fight is over: what came of it (the outcome text, rewards, damage, the death table), for the page to show. */
  outcome?: string[]
}

export interface DayProgress {
  /** Index of the option chosen for each step, or null if not done. */
  steps: (number | null)[]
  results: (string | null)[]
  combat: CombatState | null
  icons: boolean[]
  rested: boolean
  lottery: boolean
  /** The lottery's roll and what it paid (negative: lost), once played. */
  lotteryResult?: { roll: number; amount: number }
  canChangeGear: boolean
}

export interface LogEntry {
  day: number
  text: string
}

/** Why a run is on the Bookshelf: finished, a season that closed unfinished, or set aside by the player. */
export type ShelvedWhy = 'finished' | 'seasonEnded' | 'setAside'
export interface Shelved {
  /** Real date it went to the shelf. */
  on: string
  why: ShelvedWhy
}

export interface GameState {
  /** Save format: 1 = journal lines stored as copied text; 2 = compact references (see engine/saveFormat.ts). */
  version: 1 | 2
  rng: number
  hero: Hero | null
  party: PartyMember[]
  deck: Card[]
  partyDice: boolean
  dayIndex: number
  progress: DayProgress
  pending: Pending | null
  log: LogEntry[]
  finished: boolean
  /** Which rule preset this game uses. Absent = 'modern'. */
  rulesetId?: RulesetId
}

// ---------- Rulesets (see engine/ruleset.ts) ----------

/** Rule presets modeled on the 2022 (classic), 2023 (frontier) and 2024 (modern) rules. */
export type RulesetId = 'classic' | 'frontier' | 'modern'

/** Point pools a Rest refills (hero.pools; see engine/pools.ts). */
export type PoolId = 'spell' | 'chi' | 'charges' | 'surge'

export interface ConditionDef {
  label: string
  text: string
}

/** One result on the death table. `table` maps each die face (index = roll − 1) to a wound. */
export type DeathEntry =
  | { kind: 'loseCurrency'; fraction: number; text: string }
  | { kind: 'wound'; group: string; die: number; table: WoundKind[]; text: string }
  | { kind: 'loseGear'; filter: 'any' | 'magical'; text: string }
  | { kind: 'drain'; text: string }

export interface DeathTable {
  die: number
  /** entries[i] is the result for a roll of i + 1. */
  entries: DeathEntry[]
  /** Set health to half max before rolling (2022). Otherwise after (2023/2024). */
  healFirst: boolean
}

// ---------- Campaigns & calendar (phase 1) ----------
// Appended via interface merging so existing declarations stay untouched.

export interface Day {
  /** Calendar month (1–12) this page belongs to. Defaults to sequential from Jan 1. */
  month?: number
  /** Day of the month (1–31). */
  day?: number
  /** Calendar days this page covers; weekend pages (Saturday + Sunday) use 2. */
  span?: number
}

/**
 * The small, always-loaded part of a campaign: enough to list it, pick a start
 * date and a hero, and size the calendar, without shipping any pages. The full
 * `Campaign` (pages + content) is loaded on demand and registered at runtime.
 */
/** Who made a campaign: shown on its title page and in the Bookshop. */
export interface Credit {
  role: 'writer' | 'artist'
  /** The name as printed ("Written by …"). */
  name: string
  /** The maker's studio account, so everything by one person can be found later. */
  user?: string
}

export interface CampaignEntry {
  id: string
  title: string
  blurb: string
  /** Writers and artists, in the order printed. */
  credits?: Credit[]
  /** The year the pages were written for; page weekdays come from this year. */
  authoredYear: number
  /** Ruleset preset this campaign runs on (see phase 2). */
  rulesetId: RulesetId
  /** Enemy health as a multiple of toughness, tuned per campaign by the balance sim (default DEFAULT_HEALTH_FACTOR). */
  enemyHealth?: number
  /** Number of pages in the loaded campaign. */
  pageCount: number
  /** For a campaign still being written: chapters authored so far and chapters planned in all. */
  chaptersWritten?: number
  chaptersPlanned?: number
  /** Authored date of the first page (ISO). Its weekday is the campaign's anchor weekday. */
  firstDate: string
  /**
   * Saturday and Sunday share one page. The pages' own `span`s are what the
   * game plays by; this records the author's choice, so it holds even before
   * any page reaches a Saturday (the studio reads it back).
   */
  weekendPages?: boolean
  /** Heroes offered when starting (default: the base heroes). */
  heroIds?: string[]
  /** A fixed opening hero (e.g. a prologue character); skips the hero pick. */
  startHero?: string
  /** Items given to a new hero (default: 2 rations + 1 Mendwater Vial). */
  startItems?: Record<string, number>
  /** d10 table for hidden loot icons (default: the base table). */
  lootTable?: string[]
  /**
   * Pages 0 … prologuePages−1 are the prologue. Rulesets whose lottery is
   * `afterPrologue` don't offer it on those pages.
   */
  prologuePages?: number
  /**
   * A seasonal campaign can only be started from day 1 of its month until
   * SEASON_GRACE_DAYS after its last page (engine/campaign.ts), and comes back
   * every year. A run always begins on day 1 of that month (no weekday
   * alignment, no warm-up week): page 1 is the 1st. Runs already started stay
   * playable after the window closes.
   */
  season?: CampaignSeason
  /**
   * The tutorial (#149): a short campaign that always starts TUTORIAL_BACKDATE_DAYS
   * in the past, so every page is open at once. The one campaign allowed to
   * backdate. It never counts toward the desk's limits or the achievements that
   * count campaigns, and a fresh desk offers it first.
   */
  tutorial?: boolean
  /**
   * Optional explicit content version. Bump it when pages are edited in a way
   * that changes what saved journal references resolve to; it is combined with
   * the automatic content hash (see engine/packVersion.ts).
   */
  version?: string
  /**
   * Pack format this campaign needs (see engine/packFormat.ts); absent means 1.
   * An app whose PACK_FORMAT is lower refuses the pack and asks the player to
   * update, instead of failing on a field it doesn't know.
   */
  packFormat?: number
}

export interface CampaignSeason {
  /** Calendar month (1–12) the campaign starts in, on the 1st. */
  month: number
  /** Short label for the highlight on the New Campaign screen, e.g. "Holiday event". */
  label: string
  /**
   * The last page of the pack is a secret February 29 page that exists only
   * in leap years (month must be 2; it is dated by offset, 28 days after page 1). `pageCount` on the entry counts the
   * regular pages (28); a run has `pageCount + 1` pages when its year is a
   * leap year. Use `pageTotal` / `seasonPageCount` (engine/campaign.ts), never
   * `pages.length`, for how long a run is.
   */
  leapDayPage?: boolean
}

/** A loaded campaign: its catalog entry plus pages and content. */
export interface Campaign extends CampaignEntry {
  pages: Day[]
}

export interface JournalEntry {
  page: number
  /** Real ISO date the page unlocked on. */
  date: string
  lines: string[]
}

export interface GameState {
  campaignId: string
  /**
   * Real date the campaign's first page falls on. Always the same weekday as
   * the authored first page, so weekdays and weekend pages line up.
   */
  startDate: string
  /** Completed pages, oldest first. */
  journal: JournalEntry[]
}

// ---------- Per-campaign content packs ----------

/** Definitions a campaign brings with it; merged into the global registry. */
export interface ContentPack {
  heroes?: HeroDef[]
  abilities?: AbilityDef[]
  items?: ItemDef[]
  enemies?: EnemyDef[]
  members?: MemberDef[]
}

export interface Campaign {
  /** The campaign's own heroes, items, enemies… (ids must be unique across all campaigns). */
  content?: ContentPack
  /** How in-world dates are written under the real date (default: "Firstfrost N+1"). Plain data; see engine/inWorldDate.ts. */
  calendar?: InWorldCalendar
}

/**
 * An in-world calendar, as data so a pack can be plain JSON.
 * - `months`: twelve month names, one per authored month ("Firstleaf 12", weekend pages "Firstleaf 12–13").
 * - `doors`: an advent count ("The 1st door"), with an optional label for the last page.
 * - `count`: a running number from `start` ("Ring-cycle 412").
 */
export type InWorldCalendar =
  | { kind: 'months'; months: string[] }
  | { kind: 'doors'; last?: string }
  | { kind: 'count'; prefix: string; start: number }

// ---------- Prologue & vehicles (frontier rules) ----------

/** The six ship compartments; a d6 picks which one a point of damage hits. */
export type CompartmentId = 'drive' | 'helm' | 'sickbay' | 'guns' | 'bunks' | 'hold'

export interface ShipStats {
  aim?: number
  evasion?: number
  shield?: number
  /** Extra Integrity for the compartment it's attached to. */
  integrity?: number
}

export interface ShipDef {
  id: string
  name: string
  text: string
  aim: number
  evasion: number
  shield: number
  /** Starting Integrity of every compartment. */
  integrity: number
}

/** A crew member, hired into one compartment for good. */
export interface CrewDef {
  id: string
  name: string
  text: string
  fee: number
  bonus: ShipStats
}

/** One upgrade per compartment; the upgrade dictates which compartment. */
export interface ShipUpgradeDef {
  id: string
  name: string
  text: string
  price: number
  compartment: CompartmentId
  bonus: ShipStats
}

/** An enemy craft in a dogfight. */
export interface CraftDef {
  id: string
  name: string
  text: string
  /** Your d100 + Aim must reach this to take it out. */
  evade: number
  /** Its Aim: beat it with d100 + Evasion to take reduced damage. */
  aim: number
  /** Damage when your Evasion loses. */
  dmg: number
  /** Damage when your Evasion wins. */
  reduced: number
}

export interface Compartment {
  id: CompartmentId
  integrity: number
  crew?: string
  upgrade?: string
}

export interface Ship {
  defId: string
  name: string
  compartments: Compartment[]
  /** Ship Parts on hand (each restores 1 Integrity, outside combat). */
  parts: number
}

export interface DogfightState {
  craft: { defId: string; downed: boolean }[]
  round: number
  done: boolean
  won: boolean  /** Once the fight is over: what came of it, for the page to show. */
  outcome?: string[]
}

export interface ContentPack {
  ships?: ShipDef[]
  crew?: CrewDef[]
  upgrades?: ShipUpgradeDef[]
  craft?: CraftDef[]
}

export interface Day {
  /** A ship-to-ship fight, fought after the page's steps (and before any ground combat). */
  dogfight?: Fight & { craft: string[] }
  /** A shipyard: hire crew, buy/sell upgrades, buy Ship Parts. */
  dock?: { crew?: string[]; upgrades?: { id: string; price: number }[]; partsPrice?: number }
}

export interface GameState {
  ship?: Ship
}

export interface DayProgress {
  dogfight?: DogfightState | null
}

// ---------- Classic rules (phase 3): pools, followers, upgrades ----------

/** Abilities may cost points from a hero's pool (Spell, Chi, …). */
interface AbilityBase {
  cost?: { pool: PoolId; amount: number }
}

export interface HeroDef {
  /** Starting (and maximum) points in each pool. */
  pools?: Partial<Record<PoolId, number>>
}

export interface LevelSpec {
  /** Pool maximums gained at this level (current points rise by the same amount). */
  pools?: Partial<Record<PoolId, number>>
}

export interface Hero {
  /** Maximum points per pool (absent on heroes without pools). */
  poolMax?: Partial<Record<PoolId, number>>
  /** Current points per pool. */
  pools?: Partial<Record<PoolId, number>>
  /** +1 per follower that duplicates a skill the hero already has (passive bonus, or an extra use). */
  abilityBoost?: Record<string, number>
}

/** A follower: hired for a fee, paid upkeep at every Rest, lends abilities while present. */
export interface FollowerSpec {
  upkeep: number
  /** Ability ids the hero gains while this follower stays. */
  grants: string[]
}

export interface MemberDef {
  follower?: FollowerSpec
}

export interface PartyMember {
  /** Ability ids this follower actually added to the hero (removed when they leave). */
  granted?: string[]
  /** Ability ids the hero already had, so this follower added +1 to them instead (see Hero.abilityBoost). */
  boosted?: string[]
}

// ---------- Player notes ----------

/** Longest notes a run keeps, in characters (ADR 0004: about 64 KB, so a save stays far below the cloud's limits). */
export const NOTES_MAX = 64 * 1024

export interface GameState {
  /** The player's own free-text notes for this campaign run (saved and exported with it). */
  notes?: string
  /** Dates (the desk date being viewed) on which the player wrote or edited notes. */
  noteDates?: string[]
}

// ---------- Legacy marks ----------
// A chapter's finale records a lasting outcome (won or lost). Later options can
// require a mark ("va_l1_win") or its absence ("!va_l1_win").

/** One possible chapter outcome, shown on the hero sheet once earned. */
export interface LegacyDef {
  id: string
  /** Chapter number it comes from (1-based). */
  chapter: number
  name: string
  text: string
}

export interface Campaign {
  /** Legacy marks this campaign can award. */
  legacy?: LegacyDef[]
  /**
   * Index of the last page with a (ground) fight, carried by a monthly pack's
   * manifest (issue #95) so it's known before the last month loads. Absent on
   * whole packs, which find it from their pages.
   */
  lastFight?: number
}

export interface Option {
  /** Only choosable with this legacy mark or story flag; prefix with "!" to require its absence. */
  requires?: string
  /**
   * Leave the option out entirely (rather than showing it locked) while
   * `requires` isn't met. For alternative versions of one choice, where only
   * one version applies to a run.
   */
  hideLocked?: boolean
}

export interface GameState {
  /** Legacy marks earned so far in this run, oldest first. */
  legacy?: string[]
  /**
   * Story flags set so far in this run: explicit `flag` effects, plus
   * `won:<pageId>` / `lost:<pageId>` recorded when a fight page is left.
   */
  flags?: string[]
}

/**
 * A line that opens a page, bridging from what happened before. The first
 * entry whose `if` holds is shown above the page text; an entry without `if`
 * is the default. `if` is a flag or legacy mark, or `!id` for its absence;
 * it may only refer to earlier pages.
 */
export interface Opening {
  text: string
  if?: string
}

export interface Day {
  opening?: Opening[]
}

// ---------- Return rewards and achievements ----------

export interface GameState {
  /** The real date this run last gave its "well rested" welcome-back reward (once per return). */
  welcomedOn?: string
  /** On the Bookshelf, off the desk's tabs (see engine/shelf.ts). Absent = on the desk. */
  shelved?: Shelved
  /** The real date the closing card of a finished run was first shown; the run moves to the Bookshelf a week later. */
  closingSeen?: string
  /** The player's stars for the campaign (1–5), given on the closing card of a finished run. */
  rating?: number
  /** Mon-Sun weeks (their Monday) whose chest was opened in this run. */
  chestWeeks?: string[]
  /** Sunday lotteries lost in this run. */
  lotteryLosses?: number
  /** Notable moments in this run (see engine/feats.ts). */
  feats?: string[]
  /** The look chosen for this run among the styles it has unlocked (see engine/rewards.ts). Absent = default. */
  style?: Record<string, string>
  /** The Monday of the week this run's keepsake reroll was last used (once a week). */
  perkWeek?: string
}

export interface DayProgress {
  /** A natural 1 came up in this page's fight. */
  nat1?: boolean
}

// ---------- Rewards and looks as data (issue #90) ----------
// A campaign's keepsakes, page looks, token rims, emblem, finish achievement
// and New Campaign card live on its catalog entry, so a campaign that arrives
// as data brings its own. Everything here is earned by play only.

/** A small motif repeated around a token rim. */
export type RimMotif = 'dots' | 'stars' | 'snow' | 'leaf' | 'waves' | 'dash' | 'ticks' | 'diamond' | 'pearl'
export const RIM_MOTIFS: RimMotif[] = ['dots', 'stars', 'snow', 'leaf', 'waves', 'dash', 'ticks', 'diamond', 'pearl']

/** A token rim: its name, two colours (outer to inner) and an optional motif. */
export interface RimLook {
  name: string
  outer: string
  inner: string
  motif?: RimMotif
}

/** Emblem drawings in the app's shared library (src/ui/Token.tsx). */
export type EmblemArt = 'lighthouse' | 'waystone' | 'ringed-planet' | 'compass-star' | 'leaf' | 'star-tree' | 'thirteen-bell' | 'thaw-bell' | 'corked-jar' | 'compass' | 'open-hand' | 'lantern'
export const EMBLEM_ARTS: EmblemArt[] = ['lighthouse', 'waystone', 'ringed-planet', 'compass-star', 'leaf', 'star-tree', 'thirteen-bell', 'thaw-bell', 'corked-jar', 'compass', 'open-hand', 'lantern']

/**
 * A page look (paper, dice or edge). Bundled campaigns have hand-written CSS
 * for theirs in App.css; a campaign without CSS gives a `tint` and gets a
 * generic look in that colour.
 */
export interface StyleLook {
  name: string
  tint?: string
}

export interface CampaignRewards {
  /**
   * Five to eight days-played milestones, ascending. Keepsake n comes at milestone n;
   * the edge, paper and dice looks at milestones 1–3; the rims at 1 and 3;
   * the emblem token at 5.
   */
  milestones: number[]
  /** One keepsake per milestone (five to eight). The second is the free weekly reroll. */
  keepsakes: { name: string; text: string }[]
  styles: { paper: StyleLook; dice: StyleLook; edge: StyleLook }
  rims: [RimLook, RimLook]
  emblem: { name: string; art: EmblemArt }
  /** The "finish this campaign" achievement. */
  finish: { name: string; text: string }
}

/** How the campaign looks on the New Campaign screen and on the desk. */
export interface CampaignTheme {
  /** Scene art for the card's banner (an unknown name draws the generic scene). */
  scene: string
  /** Short mood line, e.g. "Ocean". */
  mood: string
  /** A few words hinting at the story. */
  tags: string[]
  /** The campaign's colour on the desk and calendar, for the light and dark themes. */
  color: { light: string; dark: string }
  /**
   * A hand-written card theme in App.css (colours plus an ambient effect).
   * Without one, the card is coloured from `color`.
   */
  className?: string
  /**
   * The Bookshop cover, uploaded in the studio. It never reaches players in
   * a pack: publishing lifts it out into the catalog listing's `cover` (with
   * the first page's picture as the fallback), so older apps, whose schemas
   * don't know it, still read every pack and entry.
   */
  cover?: DayImage
}

export interface CampaignEntry {
  rewards?: CampaignRewards
  theme?: CampaignTheme
}

// ---------- Studio packs: pictures and achievements as data (pack format 3) ----------

/**
 * A picture for a page, hero or foe, uploaded in the campaign studio. `key` is a
 * content-hashed path (`img/<sha256>.webp`) on the app's own assets host, never
 * an outside URL; the drawn `scene` stays as the fallback (and offline) art.
 */
export interface DayImage {
  key: string
  /** Describes the picture for screen readers. */
  alt: string
}

/** The shapes a page picture's scene box can take (pack format 5): 16:9, 1:1 and 3:4. */
export type PictureFrame = 'wide' | 'square' | 'tall'

/** A page's picture, which the scene crops to its frame (pack format 5 for `frame` and `focus`). */
export interface PageImage extends DayImage {
  /** The scene box's shape for this picture. Default: the classic 2:1 banner. */
  frame?: PictureFrame
  /** The point of the picture the crop keeps in view, in percent (like CSS object-position). Default: the centre. */
  focus?: { x: number; y: number }
}

/**
 * Another picture for a page (pack format 9), shown in place of its `image`
 * when `if` holds: a flag or legacy mark, `won:<pageId>`, `lost:<pageId>`, or
 * `!id` for its absence, like an Opening's.
 */
export interface PageImageIf extends PageImage {
  if: string
}

export interface Day {
  image?: PageImage
  /** Pictures that replace `image`; the first whose `if` holds is shown. */
  imageIf?: PageImageIf[]
}

/** A studio-uploaded portrait: shown instead of the drawn one, which stays as the fallback (and offline) art. */
export interface HeroDef {
  image?: DayImage
}

/** A studio-uploaded portrait, like HeroDef.image. */
export interface EnemyDef {
  image?: DayImage
  /** Drawn large in the scene and tagged "Boss" (pack format 6). Campaigns with drawn art don't need it: a hand-drawn foe is a boss. */
  boss?: boolean
}

// ---------- Friends on a page (pack format 6) ----------

export const WEATHERS = ['rain', 'snow', 'pollen', 'glints', 'smoke'] as const
export type Weather = (typeof WEATHERS)[number]

/** The most friends a page can show: there's no room for more beside the hero and the foes. */
export const MAX_FRIENDS = 2

/** Someone in the story who can stand beside the hero in a page's scene. Only a picture: no numbers, no part in the rules. */
export interface FriendDef {
  id: string
  name: string
  /** The checks require one; it's missing only in a draft that isn't finished. */
  image?: DayImage
  /**
   * Where a rider sits, when a page has the hero ride this friend (pack format 7):
   * percent across and down the square the picture is centred in. DEFAULT_SEAT without one.
   */
  seat?: { x: number; y: number }
}

/** The middle of the back, on a picture of someone flying to the right. */
export const DEFAULT_SEAT = { x: 50, y: 45 } as const

export interface ContentPack {
  friends?: FriendDef[]
}

export interface Day {
  /** Friend ids standing in the scene, nearest the hero first (at most MAX_FRIENDS). */
  friends?: string[]
  /** The friend the hero rides in this page's scene, in the air with any foes (pack format 7). Not one of `friends`. */
  mount?: string
  /** What moves in the air over this page's scene (pack format 8). Only a look: no part in the rules. */
  weather?: Weather
}

/** When a campaign's own achievement unlocks (any run of the campaign counts). */
export type AchievementUnlock =
  /** The page with this id is completed. */
  | { kind: 'page'; page: string }
  /** A story flag is set (an effect, or `won:<pageId>` / `lost:<pageId>` from a fight page). */
  | { kind: 'flag'; id: string }
  /** A legacy mark is earned. */
  | { kind: 'legacy'; id: string }
  /** The campaign is finished. */
  | { kind: 'finish' }
  /** This many pages played. */
  | { kind: 'daysPlayed'; n: number }
  /** This many fight pages won. */
  | { kind: 'fightsWon'; n: number }
  /** At least `n` story flags starting with `prefix` are set in the run ("five of the twelve faces freed"). */
  | { kind: 'flagCount'; prefix: string; n: number }
  /** A seasonal campaign played in `n` different years (a run started in each): "Back next April". */
  | { kind: 'seasons'; n: number }

/** An achievement a campaign brings as data (shown with its campaign, like the finish achievement). */
export interface PackAchievement {
  /** Unique within the campaign; the shelf id is `<campaignId>:<id>`. */
  id: string
  name: string
  /** Shown while unearned: never names a later page or spoils the story. */
  hint: string
  /** Shown once earned. */
  text: string
  when: AchievementUnlock
}

export interface CampaignEntry {
  achievements?: PackAchievement[]
}
