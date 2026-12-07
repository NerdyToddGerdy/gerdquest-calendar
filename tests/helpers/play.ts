// Playing runs with the real reducer: one bot for every test that needs a
// started, a finished page or a whole run. Imports only the engine's campaign
// registry and reducer (never the bundled catalog), so tests that load packs
// month by month can use it on a fresh engine.
import { campaign } from '@questender/engine/campaign'
import { canAdvance, initialState, meetsRequirement, optionShown, reduce, type Action } from '@questender/engine/state'
import type { Campaign, Effect, GameState, Option } from '@questender/engine/types'

/** Index of the page where the player picks who carries the story on (every option sets a hero), or -1. */
export function heroPickPage(c: Campaign): number {
  return c.pages.findIndex((p) => p.steps.some((st) => st.options.length > 1 && st.options.every((o) => (o.effects ?? []).some((e) => e.type === 'setHero'))))
}

/** Where a year-round test run starts (a Saturday). */
export const YEAR_START = '2026-01-03'

/** The start date of a run: the 1st of its month for a seasonal campaign, `YEAR_START` otherwise. */
export function startFor(campaignId: string, year = 2027): string {
  const season = campaign(campaignId).season
  return season ? `${year}-${String(season.month).padStart(2, '0')}-01` : YEAR_START
}

/** A new run, at its first page. */
export function newRun(campaignId: string, o: { heroId?: string; startDate?: string; seed?: number } = {}): GameState {
  const c = campaign(campaignId)
  const heroId = o.heroId ?? (c.startHero ? undefined : c.heroIds?.[0])
  return reduce(initialState(), { type: 'NEW_GAME', seed: o.seed ?? 1, campaignId, heroId, startDate: o.startDate ?? startFor(campaignId) })
}

/** Play the open page to its end with first options (pickpockets declined), without turning it. */
export function finishPage(s: GameState): GameState {
  for (let guard = 0; guard < 50 && !canAdvance(s); guard++) {
    if (s.pending) {
      s = s.pending.type === 'pickpocket' ? reduce(s, { type: 'PICKPOCKET', take: false }) : reduce(s, { type: 'CONFIRM' })
      continue
    }
    const next = s.progress.steps.findIndex((x) => x === null)
    s = next >= 0 ? reduce(s, { type: 'CHOOSE', step: next, option: 0 }) : reduce(s, { type: 'ROLL_ROUND' })
  }
  return s
}

/**
 * How the bot chooses where it can: the first open option, the second, or
 * "greedy": whatever leaves a mark (flags, legacy marks, virtue), so every
 * story achievement can be reached.
 */
export type Policy = 'first' | 'second' | 'greedy'

const lasting = (e: Effect) => e.type === 'flag' || e.type === 'legacy' || (e.type === 'virtue' && e.amount > 0)
const score = (o: Option) => [...(o.effects ?? []), ...(o.bands ?? []).flatMap((b) => b.effects ?? [])].filter(lasting).length

export interface RunOptions {
  seed?: number
  /** Which of the campaign's heroes to play: picked at the start, or on its hero-pick page. */
  heroIndex?: number
  startDate?: string
  /** The year a seasonal run starts in (ignored when `startDate` is given). */
  year?: number
  policy?: Policy
  /** Stop before this page index. */
  stopAtPage?: number
  /** "Today" for turning pages; far in the future unless a test wants the calendar to stop it. */
  today?: string
}

/** Play a whole run (or up to `stopAtPage`) and return the final state. */
export function playRun(campaignId: string, o: RunOptions = {}): GameState {
  const c = campaign(campaignId)
  const heroIndex = o.heroIndex ?? 0
  const pick = heroPickPage(c)
  let s = newRun(campaignId, {
    seed: o.seed ?? 1,
    startDate: o.startDate ?? startFor(campaignId, o.year),
    heroId: c.startHero ? undefined : c.heroIds?.[heroIndex],
  })
  const policy = o.policy ?? 'first'
  for (let guard = 0; guard < 30000 && !s.finished && s.dayIndex < (o.stopAtPage ?? Infinity); guard++) {
    if (s.pending) {
      s = s.pending.type === 'pickpocket' ? reduce(s, { type: 'PICKPOCKET', take: true }) : reduce(s, { type: 'CONFIRM' })
      continue
    }
    const next = s.progress.steps.findIndex((x) => x === null)
    if (next >= 0) {
      const options = c.pages[s.dayIndex].steps[next].options
      const open = options.map((opt, i) => ({ opt, i })).filter(({ opt }) => optionShown(s, opt) && meetsRequirement(s, opt.requires))
      let choice = open[0]?.i ?? 0
      if (s.dayIndex === pick && options.every((x) => (x.effects ?? []).some((e) => e.type === 'setHero'))) choice = heroIndex
      else if (policy === 'second') choice = (open[1] ?? open[0])?.i ?? 0
      else if (policy === 'greedy') choice = open.reduce((best, x) => (score(x.opt) > score(best.opt) ? x : best), open[0] ?? { opt: options[0], i: 0 }).i
      s = reduce(s, { type: 'CHOOSE', step: next, option: choice })
      continue
    }
    if (!canAdvance(s)) {
      // Combat rounds / dogfight volleys: try each roll action until one changes state.
      const tries: Action[] = [{ type: 'ROLL_ROUND' }, { type: 'ROLL_VOLLEY' } as Action]
      const moved = tries.map((a) => reduce(s, a)).find((r) => r !== s)
      if (!moved) throw new Error(`stuck on ${campaignId} page ${s.dayIndex}`)
      s = moved
      continue
    }
    if (c.pages[s.dayIndex].rest && !s.progress.rested) {
      s = reduce(s, { type: 'REST' })
      continue
    }
    s = reduce(s, { type: 'NEXT_DAY', today: o.today ?? '2100-01-01' })
  }
  return s
}

