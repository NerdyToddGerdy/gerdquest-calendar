// Letters Before the Thaw, the February campaign (#128): calendar shape with
// and without the leap-day page, season window, content integrity, scene art,
// the deliveries and their endings, rewards and achievements, and seeded
// playthroughs with every hero in a leap and an ordinary year.
import { beforeAll, describe, expect, it } from 'vitest'
import { addDays } from '@questender/engine/calendar'
import { authoredDate, campaign, defaultStartDate, isInSeason, pageDate, pageSpan, pageTotal, seasonDaysLeft, seasonalEvents, seasonWindow } from '@questender/engine/campaign'
import { ability, enemy, heroDef, item } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import {
  allAchievements,
  deliveredEveryLetter,
  everyThawPageOnItsDay,
  februaryYears,
  playedLeapDay,
  WEEK_DELIVERED_FLAGS,
  type AchievementContext,
} from '@questender/engine/achievements'
import { emptyProgress } from '@questender/engine/progress'
import { keepsakesEarned, rewardTheme } from '@questender/engine/rewards'
import { tokenRewards } from '@questender/engine/tokens'
import { canAdvance, initialState, meetsRequirement, optionShown, reduce } from '@questender/engine/state'
import { THAW_SCENES, type Day, type Effect, type GameState, type Option } from '@questender/engine/types'
import { LETTERS, letterFlag, weekFlag, WEEKS } from '@questender/engine/content/campaigns/thaw/days/index'
import { THAW_ART, THAW_SKIES } from '../src/ui/scenes/thaw'
import { campaignTheme } from '../src/ui/campaignThemes'
import { hasPortrait } from '../src/ui/portraits/art'
import { loadAllCampaignArt } from '../src/ui/sceneArt'

const lt = campaign('thaw')
const entry = BUNDLED_CATALOG.find((e) => e.id === 'thaw')!
const WEEKDAY_WORDS = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?\b/
const HERO_NAMES = /\b(Pip|Odalys|Wendell|Ione)\b/
const isCarry = (o: Option) => o.label.startsWith('Carry it a little further')

beforeAll(async () => {
  await loadAllCampaignArt()
})

function effectsOf(p: Day): Effect[] {
  const out: Effect[] = []
  for (const st of p.steps) for (const o of st.options) {
    out.push(...(o.effects ?? []))
    for (const b of o.bands ?? []) out.push(...(b.effects ?? []))
  }
  if (p.combat) out.push(...(p.combat.win ?? []), ...(p.combat.lose ?? []))
  return out
}

function textsOf(p: Day): string[] {
  const out = [p.title, p.text, p.note ?? '', ...(p.opening ?? []).map((o) => o.text)]
  for (const st of p.steps) for (const o of st.options) {
    out.push(o.label, o.result ?? '')
    for (const b of o.bands ?? []) out.push(b.text)
  }
  if (p.combat) out.push(p.combat.intro, p.combat.winText, p.combat.loseText)
  return out
}

describe('Letters Before the Thaw: calendar shape', () => {
  it('has 28 regular pages and a leap-day page, one a day, no weekend pages', () => {
    expect(entry.pageCount).toBe(28)
    expect(entry.season?.leapDayPage).toBe(true)
    expect(lt.pages).toHaveLength(29)
    for (let i = 0; i < 29; i++) {
      expect(authoredDate(lt, i)).toBe(addDays('2027-02-01', i))
      expect(pageSpan(lt, i)).toBe(1)
    }
    expect(lt.pages[28].month).toBeUndefined()
  })

  it('has 28 pages in an ordinary year and 29 in a leap year, on the right dates', () => {
    expect(pageTotal(lt, '2027-02-01')).toBe(28)
    expect(pageTotal(lt, '2028-02-01')).toBe(29)
    expect(pageDate(lt, 27, '2027-02-01')).toBe('2027-02-28')
    expect(pageDate(lt, 27, '2028-02-01')).toBe('2028-02-28')
    expect(pageDate(lt, 28, '2028-02-01')).toBe('2028-02-29')
  })

  it('fights a boss every week, rests four times and levels up twice', () => {
    const bosses = lt.pages.flatMap((p, i) => (p.combat?.enemies.length === 1 ? [i + 1] : []))
    expect(bosses).toEqual([7, 14, 21, 28])
    expect(lt.pages.flatMap((p, i) => (p.rest ? [i + 1] : []))).toEqual([6, 13, 20, 27])
    expect(lt.pages.flatMap((p, i) => (effectsOf(p).some((e) => e.type === 'levelUp') ? [i + 1] : []))).toEqual([13, 20])
  })

  it('gives its bosses January’s stats', () => {
    const stats = (id: string) => {
      const e = enemy(id)
      return [e.ac, e.toughness, e.hits, e.dmg]
    }
    expect(stats('lt_frostwarden')).toEqual(stats('jy_watchman'))
    expect(stats('lt_hoarstag')).toEqual(stats('jy_wolfmoon'))
    expect(stats('lt_closingkeeper')).toEqual(stats('jy_doorwarden'))
    expect(stats('lt_undelivered')).toEqual(stats('jy_lingering'))
  })
})

describe('Letters Before the Thaw: February, plus a week, every year', () => {
  it('can be started from February 1 until March 7, in every kind of year', () => {
    for (const year of [2027, 2028]) {
      expect(isInSeason(entry, `${year}-01-31`)).toBe(false)
      expect(isInSeason(entry, `${year}-02-01`)).toBe(true)
      expect(isInSeason(entry, `${year}-03-07`)).toBe(true)
      expect(isInSeason(entry, `${year}-03-08`)).toBe(false)
    }
    expect(seasonWindow({ ...entry, season: entry.season! }, 2027)).toEqual({ start: '2027-02-01', end: '2027-03-07' })
    expect(seasonWindow({ ...entry, season: entry.season! }, 2028)).toEqual({ start: '2028-02-01', end: '2028-03-07' })
    expect(seasonalEvents('2027-02-15').map((c) => c.id)).toEqual(['thaw'])
    expect(seasonDaysLeft(entry, '2027-02-01')).toBe(35)
    expect(seasonDaysLeft(entry, '2028-02-01')).toBe(36)
  })

  it('always begins on February 1, however late you start', () => {
    expect(defaultStartDate(entry, '2027-02-20')).toBe('2027-02-01')
    expect(defaultStartDate(entry, '2028-03-05')).toBe('2028-02-01')
  })
})

describe('Letters Before the Thaw: content', () => {
  it('references only content that exists', () => {
    for (const h of lt.heroIds!) {
      const def = heroDef(h)
      for (const a of def.abilities) expect(() => ability(a), a).not.toThrow()
      for (const lvl of Object.values(def.levels)) if (lvl.ability) expect(() => ability(lvl.ability!), lvl.ability).not.toThrow()
    }
    for (const id of Object.keys(entry.startItems ?? {})) expect(() => item(id), id).not.toThrow()
    for (const p of lt.pages) {
      for (const e of p.combat?.enemies ?? []) expect(() => enemy(e), `${p.title}: ${e}`).not.toThrow()
      for (const s of p.shop?.items ?? []) expect(() => item(s.id), `${p.title}: ${s.id}`).not.toThrow()
      for (const e of effectsOf(p)) if (e.type === 'item') expect(() => item(e.id), `${p.title}: ${e.id}`).not.toThrow()
    }
  })

  it('draws every scene it uses, and only its own scenes', () => {
    for (const s of THAW_SCENES) {
      expect(THAW_ART[s], s).toBeDefined()
      expect(THAW_SKIES[s], s).toHaveLength(2)
    }
    for (const p of lt.pages) expect(THAW_SCENES as readonly string[], p.title).toContain(p.scene)
    expect(THAW_SCENES).toContain(campaignTheme('thaw')!.scene)
  })

  it('has a portrait for every hero and boss', () => {
    for (const h of lt.heroIds!) expect(hasPortrait(h), h).toBe(true)
    for (const p of lt.pages) if (p.combat?.enemies.length === 1) expect(hasPortrait(p.combat.enemies[0]), p.combat.enemies[0]).toBe(true)
  })

  it('never names a weekday, or the hero you might be playing', () => {
    for (const p of lt.pages) for (const t of textsOf(p)) {
      expect(t, p.title).not.toMatch(WEEKDAY_WORDS)
      expect(t, p.title).not.toMatch(HERO_NAMES)
    }
  })
})

describe('Letters Before the Thaw: deliveries', () => {
  const deliveryPages = (letter: string) =>
    lt.pages.flatMap((p, i) => (p.steps.some((st) => st.options.some((o) => (o.effects ?? []).concat((o.bands ?? []).flatMap((b) => b.effects ?? [])).some((e) => e.type === 'flag' && e.id === letterFlag(letter)))) ? [i + 1] : []))

  it('delivers three letters a week, each on its own page', () => {
    expect(WEEKS.flatMap((w) => LETTERS[w])).toHaveLength(12)
    const pages = WEEKS.map((w) => LETTERS[w].map((l) => deliveryPages(l)[0]))
    expect(pages).toEqual([[2, 4, 5], [9, 11, 12], [16, 18, 20], [22, 23, 26]])
  })

  it('never makes a delivery the only way through a page', () => {
    for (const p of lt.pages) for (const st of p.steps) {
      const shown = st.options.filter((o) => !o.hideLocked || !o.requires?.startsWith('!'))
      if (!st.options.some(isCarry)) continue
      expect(shown.filter((o) => !isCarry(o)).length, p.title).toBeGreaterThanOrEqual(1)
      expect(shown.some(isCarry), p.title).toBe(true)
    }
  })

  it('shows each delivery as one version per way, whatever happened earlier', () => {
    const states = [{ legacy: [], flags: [] as string[] }, { legacy: [], flags: ['lt_w1_1', 'lt_w1_2', 'lt_w2_1', 'lt_w2_2', 'lt_w3_1', 'lt_w3_2', 'lt_w4_1', 'lt_w4_2'] }]
    for (const s of states) for (const p of lt.pages) for (const st of p.steps) {
      if (!st.options.some(isCarry)) continue
      // Two ways to deliver, plus carrying on.
      expect(st.options.filter((o) => optionShown(s, o)), p.title).toHaveLength(3)
    }
  })

  it('shows exactly one answer per week on the last page, whichever letters were delivered', () => {
    const last = lt.pages[27]
    for (const flags of [[], WEEK_DELIVERED_FLAGS, ['lt_w1_all', 'lt_w3_all']]) {
      const s = { legacy: [], flags }
      for (const st of last.steps.slice(0, 4)) {
        const shown = st.options.filter((o) => optionShown(s, o))
        expect(shown, st.title).toHaveLength(1)
        expect(meetsRequirement(s, shown[0].requires)).toBe(true)
      }
    }
  })

  it('uses the same flag names as the achievement', () => {
    expect(WEEKS.map(weekFlag)).toEqual(WEEK_DELIVERED_FLAGS)
  })

  it('makes the leap-day page a pure epilogue: no fight, nothing the ending needs', () => {
    const leap = lt.pages[28]
    expect(leap.combat).toBeUndefined()
    expect(leap.rest).toBeFalsy()
    const last = lt.pages[27]
    expect(JSON.stringify(last)).not.toMatch(/lt_leap|lt-29/)
  })
})

describe('Letters Before the Thaw: rewards', () => {
  it('unlocks its keepsakes and looks within one February, even the shortest', () => {
    expect(rewardTheme('thaw').keepsakes.map((k) => k.days)).toEqual([3, 7, 14, 21, 28])
    expect(keepsakesEarned('thaw', 28)).toHaveLength(5)
    expect(rewardTheme('thaw').styles.map((s) => s.name).sort()).toEqual(['Envelope paper', 'Frost-lace edge', 'Sealing-wax dice'])
    expect(tokenRewards().filter((t) => t.campaignId === 'thaw').map((t) => t.name)).toEqual(['Postmark rim', 'Lantern-gold rim', 'Thaw-bell emblem'])
  })
})

/** Play a whole run. `deliver` takes a delivery whenever one is offered; otherwise carries every letter on. */
function play(heroId: string, seed: number, how: { pick?: number; deliver?: boolean } = {}, year = 2027): GameState {
  const total = pageTotal(lt, `${year}-02-01`)
  const today = `${year}-02-${total}`
  let s = reduce(initialState(), { type: 'NEW_GAME', seed, campaignId: 'thaw', heroId, startDate: `${year}-02-01` })
  for (let guard = 0; guard < 6000 && !s.finished; guard++) {
    if (s.pending) {
      s = s.pending.type === 'pickpocket' ? reduce(s, { type: 'PICKPOCKET', take: true }) : reduce(s, { type: 'CONFIRM' })
      continue
    }
    const next = s.progress.steps.findIndex((x) => x === null)
    if (next >= 0) {
      const opts = lt.pages[s.dayIndex].steps[next].options
      const ok = opts.map((o, i) => [o, i] as const).filter(([o]) => optionShown(s, o) && meetsRequirement(s, o.requires))
      const carry = ok.find(([o]) => isCarry(o))
      let choice
      if (carry) choice = how.deliver ? ok.find(([o]) => !isCarry(o)) ?? carry : carry
      else choice = ok[Math.min(how.pick ?? 0, ok.length - 1)]
      s = reduce(s, { type: 'CHOOSE', step: next, option: choice![1] })
      continue
    }
    if (!canAdvance(s)) {
      s = reduce(s, { type: 'ROLL_ROUND' })
      continue
    }
    if (lt.pages[s.dayIndex].rest && !s.progress.rested) {
      s = reduce(s, { type: 'REST' })
      continue
    }
    s = reduce(s, { type: 'NEXT_DAY', today })
  }
  return s
}

describe('Letters Before the Thaw: seeded playthrough', () => {
  it.each(entry.heroIds!)('%s reaches the thaw at level 3, in an ordinary year and a leap year', (heroId) => {
    for (const [year, pages] of [[2027, 28], [2028, 29]] as const) {
      for (const how of [{ pick: 0 }, { pick: 1 }, { deliver: true }]) {
        const s = play(heroId, 40, how, year)
        expect(s.finished, `${heroId} ${year} ${JSON.stringify(how)}`).toBe(true)
        expect(s.journal).toHaveLength(pages)
        expect(s.hero!.level).toBe(3)
      }
    }
  })

  it('sets a week’s flag only when all three of its letters were delivered', () => {
    const all = play('lt_wendell', 9, { deliver: true })
    expect(deliveredEveryLetter(all)).toBe(true)
    for (const w of WEEKS) for (const l of LETTERS[w]) expect(all.flags, l).toContain(letterFlag(l))
    const none = play('lt_wendell', 9, { pick: 0 })
    expect(WEEK_DELIVERED_FLAGS.some((f) => (none.flags ?? []).includes(f))).toBe(false)
  })
})

describe('Letters Before the Thaw: achievements', () => {
  const ctx = (states: GameState[], days: string[] = []): AchievementContext => ({ states, progress: { ...emptyProgress(), days }, today: '2028-03-01' })
  const earned = (c: AchievementContext) => allAchievements().filter((a) => a.check(c)).map((a) => a.id)
  const ordinary = play('lt_ione', 7, { deliver: true }, 2027)
  const leap = play('lt_ione', 7, { deliver: true }, 2028)
  const feb = (year: number, n: number) => Array.from({ length: n }, (_, i) => addDays(`${year}-02-01`, i))

  it('awards The pass opens for finishing', () => {
    expect(earned(ctx([ordinary]))).toContain('finish-thaw')
    expect(earned(ctx([{ ...ordinary, finished: false }]))).not.toContain('finish-thaw')
  })

  it('awards Every page on its day for 28 days in an ordinary year and 29 in a leap year', () => {
    expect(everyThawPageOnItsDay(ordinary, feb(2027, 28))).toBe(true)
    expect(everyThawPageOnItsDay(ordinary, feb(2027, 27))).toBe(false)
    expect(everyThawPageOnItsDay(leap, feb(2028, 29))).toBe(true)
    expect(everyThawPageOnItsDay(leap, feb(2028, 28))).toBe(false)
    expect(everyThawPageOnItsDay({ ...ordinary, finished: false }, feb(2027, 28))).toBe(false)
    expect(earned(ctx([leap], feb(2028, 29)))).toContain('lt-every-page')
    expect(earned(ctx([leap], feb(2028, 28)))).not.toContain('lt-every-page')
  })

  it('awards Every letter delivered', () => {
    expect(earned(ctx([ordinary]))).toContain('lt-letters')
    expect(earned(ctx([{ ...ordinary, flags: [] }]))).not.toContain('lt-letters')
  })

  it('awards The Borrowed Day only for playing the leap page', () => {
    expect(playedLeapDay(leap)).toBe(true)
    expect(playedLeapDay(ordinary)).toBe(false)
    expect(earned(ctx([leap]))).toContain('lt-leap')
    expect(earned(ctx([ordinary]))).not.toContain('lt-leap')
  })

  it('awards Back next February for runs in two different years', () => {
    expect(februaryYears([ordinary, ordinary])).toBe(1)
    expect(earned(ctx([ordinary, leap]))).toContain('lt-back-next-year')
    expect(earned(ctx([ordinary]))).not.toContain('lt-back-next-year')
  })
})
