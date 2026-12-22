// The achievements shelf. Each check is a pure function of the desk's
// campaign states plus the progress record and today's date; the web app runs
// them after every action and records what is newly earned. Hints never say
// anything about future story or page titles.
import { campaign, listCatalog, pageTotal } from './campaign'
import { pagesOwed } from './desk'
import { FEAT_BOSS_CRIT, FEAT_NAT1_WON, hasFeat } from './feats'
import type { Progress } from './progress'
import { cosmetics } from './tokens'
import { keepsakesEarned, rewardTheme } from './rewards'
import { countWithPrefix, playedDates } from './state'
import type { AchievementUnlock, GameState } from './types'
import { addDays, type ISODate } from './calendar'
import { firstSeals } from './rank'

export interface AchievementContext {
  states: GameState[]
  progress: Progress
  today: ISODate
}

export interface AchievementDef {
  id: string
  name: string
  /** Shown while unearned. */
  hint: string
  /** Shown once earned. */
  text: string
  check: (c: AchievementContext) => boolean
  /** The campaign this achievement belongs to, if any. Its card only shows while that campaign is on the desk, or once earned. */
  campaign?: string
}

const anyRun = (c: AchievementContext, f: (s: GameState) => boolean) => c.states.some(f)

/** Pages this run has completed, as indexes (the page in play counts once it's complete). */
function completedPages(s: GameState): Set<number> {
  const pages = new Set(s.journal.map((j) => j.page))
  const dates = playedDates(s)
  if (dates.length > pages.size && !s.finished) pages.add(s.dayIndex)
  return pages
}

export const QUIET_RUN = 7

/** Seven pages in a row, none with a fight on it. */
export function hasQuietStretch(s: GameState): boolean {
  const done = completedPages(s)
  const c = campaign(s.campaignId)
  let run = 0
  for (let i = 0; i < c.pages.length; i++) {
    run = done.has(i) && !c.pages[i].combat ? run + 1 : 0
    if (run >= QUIET_RUN) return true
  }
  return false
}

/** Both outcomes of one Verdant chapter seen, in any runs. */
export function seenBothRoads(marks: string[]): boolean {
  const chapters = new Set(marks.flatMap((m) => /^va_l(\d+)_(win|loss)$/.exec(m)?.[1] ?? []))
  return [...chapters].some((n) => marks.includes(`va_l${n}_win`) && marks.includes(`va_l${n}_loss`))
}

/** Virtue a Saving Santa run needs at the end to make the Nice List. */
export const NICE_LIST_VIRTUE = 6

/**
 * Every real date a seasonal run has a page on: the 1st of its month on, one
 * page a day, as many as this run's year has (a leap-day page counts only in a
 * leap year). Empty for campaigns without a season.
 */
function seasonPageDates(s: GameState): ISODate[] {
  const c = campaign(s.campaignId)
  if (!c.season) return []
  return Array.from({ length: pageTotal(c, s.startDate) }, (_, i) => addDays(s.startDate, i))
}

/** A finished seasonal run whose every page was played on its own day (no catching up). */
export function everyPageOnItsDay(s: GameState, days: ISODate[]): boolean {
  if (!s.finished) return false
  const dates = seasonPageDates(s)
  const played = new Set(days)
  return dates.length > 0 && dates.every((d) => played.has(d))
}

/** How many different years a seasonal campaign has been begun in. */
export function seasonYears(states: GameState[], campaignId: string): number {
  return new Set(states.filter((s) => s.campaignId === campaignId).map((s) => s.startDate.slice(0, 4))).size
}

/** "Every page on its day" for one seasonal campaign. */
const onItsDay = (campaignId: string) => (c: AchievementContext) => anyRun(c, (s) => s.campaignId === campaignId && everyPageOnItsDay(s, c.progress.days))

/** The flags a Stopped Year run sets when each resolution was kept at all three of its tests (see campaigns/newyear). */
export const RESOLUTION_KEPT_FLAGS = ['jy_brave_kept', 'jy_kind_kept', 'jy_wise_kept']

/** A Stopped Year run that kept all three resolutions every time. */
export function keptEveryResolution(s: GameState): boolean {
  return s.campaignId === 'newyear' && RESOLUTION_KEPT_FLAGS.every((f) => (s.flags ?? []).includes(f))
}

/** The flags a Letters Before the Thaw run sets when all three of a week's letters were delivered (see campaigns/thaw). */
export const WEEK_DELIVERED_FLAGS = ['lt_w1_all', 'lt_w2_all', 'lt_w3_all', 'lt_w4_all']

/** A Letters Before the Thaw run that delivered all twelve letters. */
export function deliveredEveryLetter(s: GameState): boolean {
  return s.campaignId === 'thaw' && WEEK_DELIVERED_FLAGS.every((f) => (s.flags ?? []).includes(f))
}

/** A finished Letters Before the Thaw run that played the secret February 29 page (page 29). */
export function playedLeapDay(s: GameState): boolean {
  return s.campaignId === 'thaw' && s.finished && s.journal.some((j) => j.page === 28)
}

/** The flags a Bottled Wind run sets for each wind let out of its jar (see campaigns/bottledwind). */
export const WIND_FREED_FLAGS = ['sowing', 'mill', 'gull', 'barge', 'bluster', 'blossom', 'kite'].map((w) => `mw_wind_${w}`)

/** A Bottled Wind run that let all seven winds out of their jars. */
export function freedEveryWind(s: GameState): boolean {
  return s.campaignId === 'bottledwind' && WIND_FREED_FLAGS.every((f) => (s.flags ?? []).includes(f))
}

export const WANDERER_CAMPAIGNS = 3
export const MANY_HANDS = 10

/** Campaigns ever started or finished: the record's ids plus what's on the desk now. */
export function campaignsStarted(c: AchievementContext): number {
  return new Set([...(c.progress.started ?? []), ...c.states.map((s) => s.campaignId)]).size
}
export function campaignsFinished(c: AchievementContext): string[] {
  return [...new Set([...(c.progress.finished ?? []), ...c.states.filter((s) => s.finished).map((s) => s.campaignId)])]
}

/** Heroes whose token the record holds (every hero played, in any run; emblems and desk tokens aren't heroes). */
export function heroesPlayed(p: Progress): number {
  const notHeroes = new Set(cosmetics().map((x) => x.id))
  return p.avatars.filter((a) => !notHeroes.has(a.id)).length
}

/** A new run of a campaign the player has already finished (the finished run needn't still be on the desk). */
export function startedAgainAfterFinishing(c: AchievementContext): boolean {
  return anyRun(c, (s) => !s.finished && (c.progress.finished ?? []).includes(s.campaignId)) ||
    anyRun(c, (s) => !s.finished && c.states.some((t) => t !== s && t.finished && t.campaignId === s.campaignId))
}

/**
 * Pages finished across every campaign: what Rank has recorded (which keeps
 * pages from runs since deleted), or what the desk's runs have journalled, whichever is more.
 */
export function pagesFinished(c: AchievementContext): number {
  return Math.max(c.progress.rank?.completions.length ?? 0, c.states.reduce((n, s) => n + completedPages(s).size, 0))
}

/** A campaign that runs most of a year (no season, a long run of pages): data, not names. */
const yearLong = (s: GameState) => {
  const c = campaign(s.campaignId)
  return !c.season && c.pages.length >= 200
}

/** Reached the middle page of a year-long campaign (or finished one). */
export function halfwayAlong(s: GameState): boolean {
  return yearLong(s) && (s.finished || s.dayIndex >= Math.floor(pageTotal(campaign(s.campaignId), s.startDate) / 2))
}

/**
 * The middle of a long year: days played, pages finished, weekly chests, wax
 * seals and halfway through a year-long campaign. None needs days in a row.
 */
const MID_YEAR: AchievementDef[] = [
  { id: 'month-of-pages', name: 'A month of pages', hint: 'Play on 30 different days.', text: 'Thirty days at the desk. A month of pages, in whatever order they came.', check: (c) => c.progress.days.length >= 30 },
  { id: 'hundred-days', name: 'A hundred days', hint: 'Play on 100 different days.', text: 'A hundred days of pages. The desk knows you well by now.', check: (c) => c.progress.days.length >= 100 },
  { id: 'two-hundred-days', name: 'Two hundred days', hint: 'Play on 200 different days.', text: 'Two hundred days at the desk. Most of a year, a page at a time.', check: (c) => c.progress.days.length >= 200 },
  { id: 'five-hundred-pages', name: 'Five hundred pages', hint: 'Finish 500 pages across your campaigns.', text: 'Five hundred pages finished. A shelf’s worth of stories.', check: (c) => pagesFinished(c) >= 500 },
  { id: 'thousand-pages', name: 'A thousand pages', hint: 'Finish 1,000 pages across your campaigns.', text: 'A thousand pages. That’s a library, and you wrote your part of every one.', check: (c) => pagesFinished(c) >= 1000 },
  { id: 'ten-chests', name: 'Ten chests', hint: 'Open ten weekly chests.', text: 'Ten weeks with a chest at the end of them.', check: (c) => c.progress.chests.length >= 10 },
  { id: 'half-year-chests', name: 'Half a year of chests', hint: 'Open 26 weekly chests.', text: 'Twenty-six chests: half a year of good weeks.', check: (c) => c.progress.chests.length >= 26 },
  { id: 'fifty-seals', name: 'Fifty seals', hint: 'Seal pages on 50 different days.', text: 'Fifty days with a page sealed on its day. The calendar is getting colourful.', check: (c) => (c.progress.rank ? firstSeals(c.progress.rank).size : 0) >= 50 },
  { id: 'first-gold', name: 'First gold', hint: 'Seal every campaign you’re playing on the same day.', text: 'Every campaign sealed on one day. Your first gold seal.', check: (c) => (c.progress.rank?.golds.length ?? 0) >= 1 },
  { id: 'halfway-along', name: 'Halfway along', hint: 'Reach the middle page of a year-long campaign.', text: 'Halfway through a year of pages. The rest of the road is as long as the road behind.', check: (c) => anyRun(c, halfwayAlong) },
]

/** Achievements that aren't a campaign's own finish (see finishAchievements). */
const SHARED: AchievementDef[] = [
  { id: 'first-light', name: 'First light', hint: 'Finish a page.', text: 'Your first page is done. The calendar has begun to fill.', check: (c) => c.progress.days.length >= 1 },
  { id: 'week-of-pages', name: 'A week of pages', hint: 'Play on seven different days.', text: 'Seven different days at the desk. They needn’t have been in a row.', check: (c) => c.progress.days.length >= 7 },
  { id: 'juggler', name: 'Juggler', hint: 'Keep three campaigns on one desk.', text: 'Three stories going at once, and none of them dropped.', check: (c) => c.states.length >= 3 },
  {
    id: 'all-caught-up',
    name: 'All caught up',
    hint: 'Play on seven days and leave no campaign behind.',
    text: 'Every campaign is up to date. Nothing is waiting on you.',
    check: (c) => c.progress.days.length >= 7 && c.states.length > 0 && c.states.every((s) => pagesOwed(s, c.today) === 0),
  },
  { id: 'fortunes-favourite', name: 'Fortune’s favourite', hint: 'Land a natural 20 with a boss’s final blow.', text: 'A natural 20 on the last blow of a great fight. Luck has noticed you.', check: (c) => anyRun(c, (s) => hasFeat(s, FEAT_BOSS_CRIT)) },
  { id: 'snake-eyes-survivor', name: 'Snake eyes survivor', hint: 'Roll a natural 1 in a fight and still win it.', text: 'The dice turned on you mid-fight, and you won anyway.', check: (c) => anyRun(c, (s) => hasFeat(s, FEAT_NAT1_WON)) },
  { id: 'lottery-fool', name: 'Lottery fool', hint: 'Lose the Sunday lottery five times.', text: 'Five lost tickets. You keep buying them, and that is its own kind of luck.', check: (c) => c.states.reduce((n, s) => n + (s.lotteryLosses ?? 0), 0) >= 5 },
  { id: 'hoarder', name: 'Hoarder', hint: 'Hold 200 of a campaign’s currency at once.', text: 'A purse so heavy it clinks when you breathe.', check: (c) => anyRun(c, (s) => (s.hero?.glint ?? 0) >= 200) },
  { id: 'quiet-stretch', name: 'A quiet stretch', hint: 'Finish seven pages in a row without a fight.', text: 'Seven pages, and not one blade drawn.', check: (c) => anyRun(c, hasQuietStretch) },
  { id: 'both-roads', campaign: 'verdant', name: 'Both roads', hint: 'In the Verdant Accord, see both outcomes of one chapter across different runs.', text: 'You have walked both roads of one chapter now, and know what each costs.', check: (c) => seenBothRoads(c.progress.marks) },
  {
    id: 'keepsake-keeper',
    name: 'Keepsake keeper',
    hint: 'Earn every keepsake in one campaign.',
    text: 'The whole shelf is full for one campaign.',
    check: (c) => anyRun(c, (s) => { const n = rewardTheme(s.campaignId).keepsakes.length; return n > 0 && keepsakesEarned(s.campaignId, playedDates(s).length).length === n }),
  },
  { id: 'completionist', name: 'Completionist', hint: 'Finish any campaign.', text: 'You reached the last page of a campaign.', check: (c) => anyRun(c, (s) => s.finished) },
  { id: 'homecoming', name: 'Homecoming', hint: 'Come back after a few days away.', text: 'You were away a while, and the pages kept your place.', check: (c) => anyRun(c, (s) => !!s.welcomedOn) },
  { id: 'first-chest', name: 'First chest', hint: 'Play on five days in one week and open the chest.', text: 'A week of showing up, and a small reward for it.', check: (c) => c.progress.chests.length >= 1 },
  { id: 'wanderer', name: 'Wanderer', hint: `Start runs in ${WANDERER_CAMPAIGNS} different campaigns, over time or all at once.`, text: 'Three different stories begun. Where you go next is up to you.', check: (c) => campaignsStarted(c) >= WANDERER_CAMPAIGNS },
  { id: 'well-travelled', name: 'Well travelled', hint: 'Finish 2 different campaigns.', text: 'Two roads walked to their ends, and a silver rim for the boots.', check: (c) => campaignsFinished(c).length >= 2 },
  { id: 'far-travelled', name: 'Far travelled', hint: 'Finish 4 different campaigns.', text: 'Four roads walked to their ends. The map is starting to look lived in.', check: (c) => campaignsFinished(c).length >= 4 },
  {
    id: 'every-road',
    name: 'Every road',
    hint: 'Finish every campaign in the catalog.',
    text: 'Every road on the map has been walked to its end.',
    check: (c) => { const all = listCatalog().filter((e) => !e.tutorial).map((e) => e.id); return all.length > 0 && all.every((id) => campaignsFinished(c).includes(id)) },
  },
  { id: 'many-hands', name: 'Many hands', hint: `Play as ${MANY_HANDS} different heroes.`, text: 'Ten different heroes have taken their turn at your desk.', check: (c) => heroesPlayed(c.progress) >= MANY_HANDS },
  { id: 'full-circle', name: 'Full circle', hint: 'Start a new run of a campaign you have already finished.', text: 'You finished it once and turned back to the first page anyway.', check: startedAgainAfterFinishing },
  {
    id: 'every-door',
    campaign: 'santa',
    name: 'Every door on its day',
    hint: 'In Saving Santa, open each of the 25 doors on its own day.',
    text: 'Twenty-five mornings in a row, one door each. Not one opened early, not one left for later.',
    check: onItsDay('santa'),
  },
  {
    id: 'nice-list',
    campaign: 'santa',
    name: 'On the Nice List',
    hint: `Reach Christmas morning in Saving Santa with ${NICE_LIST_VIRTUE} or more virtue.`,
    text: 'Somewhere in the North, a name has been written down twice, in silver ink, and underlined.',
    check: (c) => anyRun(c, (s) => s.campaignId === 'santa' && s.finished && (s.hero?.virtue ?? 0) >= NICE_LIST_VIRTUE),
  },
  {
    id: 'back-next-year',
    campaign: 'santa',
    name: 'Back next December',
    hint: 'Play Saving Santa in two different Decembers.',
    text: 'The doors opened again this year, and so did you.',
    check: (c) => seasonYears(c.states, 'santa') >= 2,
  },
  {
    id: 'jy-every-page',
    campaign: 'newyear',
    name: 'Every page on its day',
    hint: 'In The Stopped Year, play each of the 31 pages on its own day.',
    text: 'Thirty-one mornings, one page each, and the year carried in one day at a time.',
    check: onItsDay('newyear'),
  },
  {
    id: 'jy-resolutions',
    campaign: 'newyear',
    name: 'Every resolution kept',
    hint: 'In The Stopped Year, keep all three of your resolutions every time they’re tested.',
    text: 'Braver, kinder, wiser: every time it counted. Underlined twice in the almanac.',
    check: (c) => anyRun(c, keptEveryResolution),
  },
  {
    id: 'jy-back-next-year',
    campaign: 'newyear',
    name: 'Back next January',
    hint: 'Play The Stopped Year in two different Januarys.',
    text: 'Old Tolly struck thirteen again, and again you carried the new year in.',
    check: (c) => seasonYears(c.states, 'newyear') >= 2,
  },
  {
    id: 'lt-every-page',
    campaign: 'thaw',
    name: 'Every page on its day',
    hint: 'In Letters Before the Thaw, play every page on its own day, however many the year has.',
    text: 'A page a day, all of February, and not one letter left to the last night.',
    check: onItsDay('thaw'),
  },
  {
    id: 'lt-letters',
    campaign: 'thaw',
    name: 'Every letter delivered',
    hint: 'In Letters Before the Thaw, deliver all twelve letters.',
    text: 'Twelve letters, twelve doors, and every one answered.',
    check: (c) => anyRun(c, deliveredEveryLetter),
  },
  {
    id: 'lt-leap',
    campaign: 'thaw',
    name: 'The Borrowed Day',
    hint: 'Some Februarys have one more page than others.',
    text: 'A day the calendar lent you, spent on one last letter.',
    check: (c) => anyRun(c, playedLeapDay),
  },
  {
    id: 'lt-back-next-year',
    campaign: 'thaw',
    name: 'Back next February',
    hint: 'Play Letters Before the Thaw in two different Februarys.',
    text: 'Sallow Pass froze again, and again you carried the post across it.',
    check: (c) => seasonYears(c.states, 'thaw') >= 2,
  },
  {
    id: 'mw-every-page',
    campaign: 'bottledwind',
    name: 'Every page on its day',
    hint: 'In The Bottled Wind, play each of the 31 pages on its own day.',
    text: 'All of March, lion to lamb, one page a day and not one gust missed.',
    check: onItsDay('bottledwind'),
  },
  {
    id: 'mw-winds',
    campaign: 'bottledwind',
    name: 'Every wind uncorked',
    hint: 'In The Bottled Wind, let all seven winds out of their jars.',
    text: 'Sowing, mill, gull, barge, bluster, blossom and kite: every wind came home.',
    check: (c) => anyRun(c, freedEveryWind),
  },
  {
    id: 'mw-back-next-year',
    campaign: 'bottledwind',
    name: 'Back next March',
    hint: 'Play The Bottled Wind in two different Marches.',
    text: 'The winds went into their jars again, and again you let them out.',
    check: (c) => seasonYears(c.states, 'bottledwind') >= 2,
  },
]

/**
 * One "finish this campaign" achievement per catalogued campaign, from its
 * `rewards.finish` data, in catalog order.
 */
export function finishAchievements(): AchievementDef[] {
  return listCatalog().flatMap((e): AchievementDef[] => {
    if (!e.rewards) return []
    const { name, text } = e.rewards.finish
    return [{ id: `finish-${e.id}`, campaign: e.id, name, hint: `Finish ${e.title}.`, text, check: (c) => anyRun(c, (s) => s.campaignId === e.id && s.finished) }]
  })
}

/** Has this run met a data achievement's unlock point? */
export function unlockMet(s: GameState, when: AchievementUnlock): boolean {
  switch (when.kind) {
    case 'finish':
      return s.finished
    case 'flag':
      return (s.flags ?? []).includes(when.id)
    case 'legacy':
      return (s.legacy ?? []).includes(when.id)
    case 'daysPlayed':
      return completedPages(s).size >= when.n
    case 'fightsWon':
      return (s.flags ?? []).filter((f) => f.startsWith('won:')).length >= when.n
    case 'flagCount':
      return countWithPrefix(s, when.prefix) >= when.n
    case 'seasons':
      // Needs every run of the campaign, not one: packAchievements checks it with seasonYears.
      return false
    case 'page': {
      const index = campaign(s.campaignId).pages.findIndex((p) => p.id === when.page)
      return index >= 0 && completedPages(s).has(index)
    }
  }
}

/**
 * The achievements campaigns bring as data (`achievements` on the catalog
 * entry, pack format 3), in catalog order. Shelf ids are `<campaignId>:<id>`,
 * so they can't collide with the hand-written ones or another campaign's.
 */
export function packAchievements(): AchievementDef[] {
  return listCatalog().flatMap((e) =>
    (e.achievements ?? []).map((a): AchievementDef => ({
      id: `${e.id}:${a.id}`,
      campaign: e.id,
      name: a.name,
      hint: a.hint,
      text: a.text,
      check: (c) => (a.when.kind === 'seasons' ? seasonYears(c.states, e.id) >= a.when.n : anyRun(c, (s) => s.campaignId === e.id && unlockMet(s, a.when))),
    })),
  )
}

const isTutorial = (id: string) => !!listCatalog().find((e) => e.id === id)?.tutorial

/** The context without the tutorial (#149): its run and campaign id never count toward "real" campaign achievements. */
function withoutTutorial(c: AchievementContext): AchievementContext {
  const real = (ids?: string[]) => ids?.filter((id) => !isTutorial(id))
  return { ...c, states: c.states.filter((s) => !isTutorial(s.campaignId)), progress: { ...c.progress, started: real(c.progress.started), finished: real(c.progress.finished) } }
}

/** The tutorial's own: the one achievement that looks at the tutorial run. Finishing it earns a set of dice (DESK_STYLES). */
const TUTORIAL: AchievementDef[] = [
  {
    id: 'practice-week',
    campaign: 'tutorial',
    name: 'A practice week',
    hint: 'Finish A Week at the Desk.',
    text: 'Seven pages, one of every kind. Tack has pinned your name to the Calendar, and a set of brass-pin dice to your desk.',
    check: (c) => anyRun(c, (s) => isTutorial(s.campaignId) && s.finished) || (c.progress.finished ?? []).some(isTutorial),
  },
]

/** Every achievement on the shelf, in shelf order. */
export function allAchievements(): AchievementDef[] {
  return [...TUTORIAL, ...[...SHARED, ...MID_YEAR, ...finishAchievements(), ...packAchievements()].map((a) => ({ ...a, check: (c: AchievementContext) => a.check(withoutTutorial(c)) }))]
}

/**
 * The achievements to show on the shelf: every desk-wide one, plus a
 * campaign's own only while a run of it is on the desk (not on the
 * Bookshelf), or once earned. Others stay hidden, so the shelf never lists
 * achievements for campaigns you aren't playing.
 */
export function shownAchievements(activeCampaigns: readonly string[], earned: ReadonlySet<string>): AchievementDef[] {
  return allAchievements().filter((a) => !a.campaign || earned.has(a.id) || activeCampaigns.includes(a.campaign))
}

/** Ids of achievements whose condition holds now and that the record doesn't have yet. */
export function newlyEarned(c: AchievementContext): string[] {
  const have = new Set(c.progress.achievements.map((a) => a.id))
  return allAchievements().filter((a) => !have.has(a.id) && a.check(c)).map((a) => a.id)
}

export function achievementDef(id: string): AchievementDef | undefined {
  return allAchievements().find((a) => a.id === id)
}
