// The tutorial campaign (#149): one of each kind of page, started a week in the
// past so every page is open, never counted against the desk, and playable from
// the first page to the last.
import { describe, expect, it } from 'vitest'
import { addDays } from '@questender/engine/calendar'
import { campaign, defaultStartDate, isPageUnlocked, startDateOptions, TUTORIAL_BACKDATE_DAYS, unlockedThrough } from '@questender/engine/campaign'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { allAchievements, type AchievementContext } from '@questender/engine/achievements'
import { emptyProgress, syncProgress } from '@questender/engine/progress'
import { DESK_STYLES } from '@questender/engine/rewards'
import { deskFull } from '@questender/engine/shelf'
import { canAdvance, initialState, reduce } from '@questender/engine/state'
import type { Day, GameState } from '@questender/engine/types'
import { enemy, item } from '@questender/engine/content'
import { campaignTheme } from '../src/ui/campaignThemes'
import { effectsOf } from './helpers/content'

const TODAY = '2026-12-02'
const tu = campaign('tutorial')
const entry = BUNDLED_CATALOG.find((e) => e.id === 'tutorial')!

/**
 * Every kind of page or step the engine supports, and how to tell the tutorial
 * has one. Add a line here when the engine gains a kind of page, and add the
 * page to the tutorial (or say in the tutorial's header why not).
 */
const KINDS: Record<string, (pages: Day[]) => boolean> = {
  'do it: a step with one option': (p) => p.some((d) => d.steps.some((s) => s.options.length === 1 && !s.options[0].check)),
  'choose: a step with several options': (p) => p.some((d) => d.steps.some((s) => s.options.length > 1)),
  'do all below, in any order': (p) => p.some((d) => d.anyOrder && d.steps.length > 1),
  'check with low, middle and high results': (p) => p.some((d) => d.steps.some((s) => s.options.some((o) => o.check && (o.bands?.length ?? 0) >= 3))),
  'combat with forgiving lose effects': (p) => p.some((d) => d.combat && (d.combat.lose ?? []).length > 0 && d.combat.lose!.every((e) => e.type === 'damage' && e.amount <= 1)),
  'hidden loot icon': (p) => p.some((d) => d.icons?.some((i) => i.kind === 'loot')),
  'hidden pickpocket icon': (p) => p.some((d) => d.icons?.some((i) => i.kind === 'pickpocket')),
  'shop': (p) => p.some((d) => (d.shop?.items.length ?? 0) > 0),
  'a hire in the shop': (p) => p.some((d) => (d.shop?.hires?.length ?? 0) > 0),
  'rest': (p) => p.some((d) => d.rest),
  'gear found': (p) => p.some((d) => effectsOf(d).some((e) => e.type === 'item' && item(e.id).kind === 'gear')),
  'choose a hero': (p) => p.some((d) => d.steps.some((s) => s.options.filter((o) => o.effects?.some((e) => e.type === 'setHero')).length > 1)),
  'a level up': (p) => p.some((d) => effectsOf(d).some((e) => e.type === 'levelUp')),
}

describe('Tutorial: one of each kind of page', () => {
  it.each(Object.keys(KINDS))('has %s', (kind) => {
    expect(KINDS[kind](tu.pages)).toBe(true)
  })

  it('is a week of seven pages, one a day, with its own ids', () => {
    expect(tu.pages).toHaveLength(7)
    expect(entry.pageCount).toBe(7)
    expect(tu.pages.map((p) => p.id)).toEqual(['tu-1', 'tu-2', 'tu-3', 'tu-4', 'tu-5', 'tu-6', 'tu-7'])
  })

  it('fights one easy foe', () => {
    const fights = tu.pages.filter((p) => p.combat)
    expect(fights).toHaveLength(1)
    expect(fights[0].combat!.enemies).toHaveLength(1)
    expect(enemy(fights[0].combat!.enemies[0]).dmg).toBeLessThanOrEqual(2)
  })

  it('has a card for the New campaign picker, with no hand-written CSS needed', () => {
    expect(campaignTheme('tutorial')?.className).toBe('theme-data')
  })
})

describe('Tutorial: starts in the past', () => {
  it('starts seven days back and has every page open today', () => {
    expect(entry.tutorial).toBe(true)
    expect(TUTORIAL_BACKDATE_DAYS).toBe(7)
    const start = defaultStartDate(entry, TODAY)
    expect(start).toBe(addDays(TODAY, -7))
    expect(startDateOptions(entry, TODAY)).toEqual([start])
    expect(unlockedThrough(tu, start, TODAY)).toBe(tu.pages.length - 1)
    for (let i = 0; i < tu.pages.length; i++) expect(isPageUnlocked(tu, i, start, TODAY)).toBe(true)
  })

  it('is the only campaign that backdates', () => {
    expect(BUNDLED_CATALOG.filter((e) => e.tutorial).map((e) => e.id)).toEqual(['tutorial'])
  })
})

/** Play a whole run in one sitting, as the app does on its start date. */
function play(heroPick: number, seed: number): { s: GameState; lowestHp: number } {
  const start = defaultStartDate(entry, TODAY)
  let s = reduce(initialState(), { type: 'NEW_GAME', seed, campaignId: 'tutorial', startDate: start })
  let lowestHp = s.hero!.hp
  for (let guard = 0; guard < 2000 && !s.finished; guard++) {
    lowestHp = Math.min(lowestHp, s.hero!.hp)
    if (s.pending) {
      s = s.pending.type === 'pickpocket' ? reduce(s, { type: 'PICKPOCKET', take: true }) : reduce(s, { type: 'CONFIRM' })
      continue
    }
    const next = s.progress.steps.findIndex((x) => x === null)
    if (next >= 0) {
      const opts = tu.pages[s.dayIndex].steps[next].options
      s = reduce(s, { type: 'CHOOSE', step: next, option: Math.min(heroPick, opts.length - 1) })
      continue
    }
    if (!canAdvance(s)) {
      s = reduce(s, { type: 'ROLL_ROUND' })
      continue
    }
    if (tu.pages[s.dayIndex].rest && !s.progress.rested) {
      s = reduce(s, { type: 'REST' })
      continue
    }
    s = reduce(s, { type: 'NEXT_DAY', today: TODAY })
  }
  return { s, lowestHp }
}

describe('Tutorial: playable start to finish', () => {
  it.each([0, 1, 2])('hero choice %i finishes all seven pages in one sitting and nobody nearly dies', (pick) => {
    for (let seed = 1; seed <= 25; seed++) {
      const { s, lowestHp } = play(pick, seed)
      expect(s.finished, `seed ${seed}`).toBe(true)
      expect(s.journal).toHaveLength(7)
      expect(lowestHp, `seed ${seed}`).toBeGreaterThanOrEqual(4)
    }
  })

  it('plays as the chosen hero from page one on', () => {
    const { s } = play(1, 3)
    expect(s.hero!.defId).toBe('isolde')
  })
})

describe('Tutorial: apart from the desk and the achievements', () => {
  const run = (campaignId: string, startDate: string, finished = false): GameState => ({ ...initialState(), campaignId, startDate, finished, hero: initialState().hero })

  it('never takes a desk space, nor fills the desk', () => {
    const five = ['brightwatch', 'emberroad', 'halcyon', 'starwake', 'verdant'].map((id, i) => run(id, `2026-0${i + 1}-01`))
    expect(deskFull('brightwatch', five)).not.toBeNull()
    // Full of real campaigns, it can still start the tutorial.
    expect(deskFull('tutorial', five)).toBeNull()
    // And a tutorial run on the desk doesn't count towards the free campaigns' three.
    expect(deskFull('brightwatch', [run('tutorial', '2026-11-25'), ...five.slice(0, 2)])).toBeNull()
  })

  it('does not count toward the campaign achievements', () => {
    const states = [run('tutorial', '2026-11-25', true)]
    const ctx: AchievementContext = { states, progress: { ...emptyProgress(), started: ['tutorial'], finished: ['tutorial'] }, today: TODAY }
    const earned = allAchievements().filter((a) => a.check(ctx)).map((a) => a.id)
    for (const id of ['completionist', 'wanderer', 'well-travelled', 'every-road', 'full-circle', 'juggler']) expect(earned).not.toContain(id)
  })

  it('earns its own achievement, A practice week, and with it the brass-pin dice', () => {
    const ctx = (finished: boolean): AchievementContext => ({ states: [run('tutorial', '2026-11-25', finished)], progress: { ...emptyProgress(), started: ['tutorial'], finished: finished ? ['tutorial'] : [] }, today: TODAY })
    const earned = (c: AchievementContext) => allAchievements().filter((a) => a.check(c)).map((a) => a.id)
    expect(earned(ctx(false))).not.toContain('practice-week')
    expect(earned(ctx(true))).toContain('practice-week')
    const dice = DESK_STYLES.find((d) => d.achievement === 'practice-week')!
    expect(dice).toMatchObject({ id: 'desk-brass-pin', category: 'dice' })
    // Once the achievement is on the record, the dice are among the looks to pick in Customize.
    const p = syncProgress({ ...emptyProgress(), achievements: [{ id: 'practice-week', date: TODAY }] }, [], TODAY)
    expect(p.looks.map((l) => l.id)).toContain('desk-brass-pin')
  })
})

describe('the practice week explains what every campaign shares', () => {
  // Picked by data: the catalog's tutorial campaign, whatever it is called.
  const tut = campaign(BUNDLED_CATALOG.find((e) => e.tutorial)!.id)
  const words = tut.pages.map((p) => `${p.text} ${p.note ?? ''}`).join(' ')
  it.each([
    ['XP and Rank', /\bXP\b/],
    ['wax seals on the day', /wax seal/],
    ['plain seals for pages caught up later', /plain seal/],
    ['the holiday pause', /Pause in Settings|holiday pause/i],
  ])('mentions %s', (_what, re) => expect(words).toMatch(re))
})
