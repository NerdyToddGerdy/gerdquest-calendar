// The Stopped Year, the January campaign (#127): calendar shape, season
// window, content integrity, scene art, resolutions, rewards and
// achievements, and a seeded playthrough with every hero.
import { describe, expect, it } from 'vitest'
import { addDays } from '@questender/engine/calendar'
import { authoredDate, campaign, defaultStartDate, isInSeason, pageDate, pageSpan, seasonDaysLeft, seasonalEvents } from '@questender/engine/campaign'
import { ability, enemy, heroDef, item } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { allAchievements, everyJanuaryPageOnItsDay, januaryYears, keptEveryResolution, RESOLUTION_KEPT_FLAGS, type AchievementContext } from '@questender/engine/achievements'
import { emptyProgress } from '@questender/engine/progress'
import { keepsakesEarned, rewardTheme } from '@questender/engine/rewards'
import { tokenRewards } from '@questender/engine/tokens'
import { canAdvance, initialState, meetsRequirement, optionShown, reduce } from '@questender/engine/state'
import { NEWYEAR_SCENES, type Day, type Effect, type GameState, type Option } from '@questender/engine/types'
import { keptFlag, RESOLUTIONS } from '@questender/engine/content/campaigns/newyear/days/index'
import { NEWYEAR_ART, NEWYEAR_SKIES } from '../src/ui/scenes/newyear'
import { campaignTheme } from '../src/ui/campaignThemes'
import { hasPortrait } from '../src/ui/portraits/art'

const jy = campaign('newyear')
const entry = BUNDLED_CATALOG.find((e) => e.id === 'newyear')!
const WEEKDAY_WORDS = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?\b/
const HERO_NAMES = /\b(Dunstan|Hesper|Merry|Wenna)\b/
const isKeep = (o: Option) => o.label.startsWith('Keep your resolution')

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

describe('The Stopped Year: calendar shape', () => {
  it('has one page a day, January 1 to 31, no weekend pages', () => {
    expect(jy.pages).toHaveLength(31)
    for (let i = 0; i < 31; i++) {
      expect(authoredDate(jy, i)).toBe(addDays('2027-01-01', i))
      expect(pageSpan(jy, i)).toBe(1)
    }
  })

  it('lands each page on the same January date every year', () => {
    for (const year of [2027, 2028, 2032]) {
      expect(pageDate(jy, 0, `${year}-01-01`)).toBe(`${year}-01-01`)
      expect(pageDate(jy, 30, `${year}-01-01`)).toBe(`${year}-01-31`)
    }
  })

  it('fights a boss every week, rests four times and levels up twice', () => {
    const bosses = jy.pages.flatMap((p, i) => (p.combat?.enemies.length === 1 ? [i + 1] : []))
    expect(bosses).toEqual([7, 14, 21, 30])
    expect(jy.pages.flatMap((p, i) => (p.rest ? [i + 1] : []))).toEqual([6, 13, 20, 27])
    expect(jy.pages.flatMap((p, i) => (effectsOf(p).some((e) => e.type === 'levelUp') ? [i + 1] : []))).toEqual([13, 20])
  })
})

describe('The Stopped Year: January, plus a week, every year', () => {
  it('can be started from January 1 until February 7', () => {
    expect(isInSeason(entry, '2026-12-31')).toBe(false)
    expect(isInSeason(entry, '2027-01-01')).toBe(true)
    expect(isInSeason(entry, '2027-02-07')).toBe(true)
    expect(isInSeason(entry, '2027-02-08')).toBe(false)
    expect(seasonalEvents('2027-01-15').map((c) => c.id)).toEqual(['newyear'])
    expect(seasonDaysLeft(entry, '2027-01-01')).toBe(38)
  })

  it('always begins on January 1, however late you start', () => {
    expect(defaultStartDate(entry, '2027-01-20')).toBe('2027-01-01')
    expect(defaultStartDate(entry, '2027-02-05')).toBe('2027-01-01')
  })
})

describe('The Stopped Year: content', () => {
  it('references only content that exists', () => {
    for (const h of jy.heroIds!) {
      const def = heroDef(h)
      for (const a of def.abilities) expect(() => ability(a), a).not.toThrow()
      for (const lvl of Object.values(def.levels)) if (lvl.ability) expect(() => ability(lvl.ability!), lvl.ability).not.toThrow()
    }
    for (const id of Object.keys(entry.startItems ?? {})) expect(() => item(id), id).not.toThrow()
    for (const p of jy.pages) {
      for (const e of p.combat?.enemies ?? []) expect(() => enemy(e), `${p.title}: ${e}`).not.toThrow()
      for (const s of p.shop?.items ?? []) expect(() => item(s.id), `${p.title}: ${s.id}`).not.toThrow()
      for (const e of effectsOf(p)) if (e.type === 'item') expect(() => item(e.id), `${p.title}: ${e.id}`).not.toThrow()
    }
  })

  it('draws every scene it uses, and only its own scenes', () => {
    for (const s of NEWYEAR_SCENES) {
      expect(NEWYEAR_ART[s], s).toBeDefined()
      expect(NEWYEAR_SKIES[s], s).toHaveLength(2)
    }
    for (const p of jy.pages) expect(NEWYEAR_SCENES as readonly string[], p.title).toContain(p.scene)
    expect(NEWYEAR_SCENES).toContain(campaignTheme('newyear')!.scene)
  })

  it('has a portrait for every hero and boss', () => {
    for (const h of jy.heroIds!) expect(hasPortrait(h), h).toBe(true)
    for (const p of jy.pages) if (p.combat?.enemies.length === 1) expect(hasPortrait(p.combat.enemies[0]), p.combat.enemies[0]).toBe(true)
  })

  it('never names a weekday, or the hero you might be playing', () => {
    for (const p of jy.pages) for (const t of textsOf(p)) {
      expect(t, p.title).not.toMatch(WEEKDAY_WORDS)
      expect(t, p.title).not.toMatch(HERO_NAMES)
    }
  })
})

describe('The Stopped Year: resolutions', () => {
  const tests = (r: string) => jy.pages.flatMap((p, i) => (p.steps.some((st) => st.options.some((o) => isKeep(o) && o.label.includes(`be ${r}`))) ? [i + 1] : []))

  it('tests each resolution three times, spread over the month', () => {
    expect(tests('braver')).toEqual([5, 15, 25])
    expect(tests('kinder')).toEqual([9, 18, 26])
    expect(tests('wiser')).toEqual([11, 16, 28])
  })

  it('never makes the resolution the only way through a page', () => {
    for (const p of jy.pages) for (const st of p.steps) {
      if (!st.options.some(isKeep)) continue
      expect(st.options.filter((o) => !isKeep(o)).length, p.title).toBeGreaterThanOrEqual(1)
    }
  })

  it('shows exactly one version of each later test, whatever happened before', () => {
    const states = [{ legacy: [], flags: [] }, { legacy: [], flags: ['jy_brave1', 'jy_kind1', 'jy_wise1', 'jy_brave2', 'jy_kind2', 'jy_wise2'] }]
    for (const s of states) for (const p of jy.pages) for (const st of p.steps) {
      const keeps = st.options.filter(isKeep)
      if (keeps.length) expect(keeps.filter((o) => optionShown(s, o)), p.title).toHaveLength(1)
    }
  })

  it('looks back on each resolution on the last page with one line or the other', () => {
    const last = jy.pages[30]
    for (const flags of [[], RESOLUTION_KEPT_FLAGS]) {
      const s = { legacy: [], flags }
      for (const st of last.steps.slice(1)) {
        const shown = st.options.filter((o) => optionShown(s, o))
        expect(shown, st.title).toHaveLength(1)
        expect(meetsRequirement(s, shown[0].requires)).toBe(true)
      }
    }
  })

  it('uses the same flag names as the achievement', () => {
    expect(RESOLUTIONS.map(keptFlag)).toEqual(RESOLUTION_KEPT_FLAGS)
  })
})

describe('The Stopped Year: rewards', () => {
  it('unlocks its keepsakes and looks within one January', () => {
    expect(rewardTheme('newyear').keepsakes.map((k) => k.days)).toEqual([3, 7, 14, 21, 31])
    expect(keepsakesEarned('newyear', 31)).toHaveLength(5)
    expect(rewardTheme('newyear').styles.map((s) => s.name).sort()).toEqual(['Almanac paper', 'Frost-silver dice', 'Midnight edge'])
    expect(tokenRewards().filter((t) => t.campaignId === 'newyear').map((t) => t.name)).toEqual(['Clock-face rim', 'Midnight-gold rim', 'Thirteenth-bell emblem'])
  })
})

/** Play a whole run. `keep` takes every "Keep your resolution" option; otherwise option `pick` (or the last there is). */
function play(heroId: string, seed: number, how: { pick?: number; keep?: boolean } = {}, year = 2027): GameState {
  let s = reduce(initialState(), { type: 'NEW_GAME', seed, campaignId: 'newyear', heroId, startDate: `${year}-01-01` })
  for (let guard = 0; guard < 6000 && !s.finished; guard++) {
    if (s.pending) {
      s = s.pending.type === 'pickpocket' ? reduce(s, { type: 'PICKPOCKET', take: true }) : reduce(s, { type: 'CONFIRM' })
      continue
    }
    const next = s.progress.steps.findIndex((x) => x === null)
    if (next >= 0) {
      const opts = jy.pages[s.dayIndex].steps[next].options
      const ok = opts.map((o, i) => [o, i] as const).filter(([o]) => meetsRequirement(s, o.requires))
      const kept = how.keep ? ok.find(([o]) => isKeep(o)) : undefined
      const plain = ok.filter(([o]) => !isKeep(o))
      const choice = kept ?? plain[Math.min(how.pick ?? 0, plain.length - 1)] ?? ok[0]
      s = reduce(s, { type: 'CHOOSE', step: next, option: choice[1] })
      continue
    }
    if (!canAdvance(s)) {
      s = reduce(s, { type: 'ROLL_ROUND' })
      continue
    }
    if (jy.pages[s.dayIndex].rest && !s.progress.rested) {
      s = reduce(s, { type: 'REST' })
      continue
    }
    s = reduce(s, { type: 'NEXT_DAY', today: `${year}-01-31` })
  }
  return s
}

describe('The Stopped Year: seeded playthrough', () => {
  it.each(entry.heroIds!)('%s reaches the first morning at level 3', (heroId) => {
    for (const how of [{ pick: 0 }, { pick: 1 }, { keep: true }]) {
      const s = play(heroId, 40, how)
      expect(s.finished, `${heroId} ${JSON.stringify(how)}`).toBe(true)
      expect(s.journal).toHaveLength(31)
      expect(s.hero!.level).toBe(3)
    }
  })

  it('records a kept resolution only when it was kept every time', () => {
    const all = play('jy_wenna', 9, { keep: true })
    expect(keptEveryResolution(all)).toBe(true)
    const none = play('jy_wenna', 9, { pick: 0 })
    expect(RESOLUTION_KEPT_FLAGS.some((f) => (none.flags ?? []).includes(f))).toBe(false)
  })
})

describe('The Stopped Year: achievements', () => {
  const ctx = (states: GameState[], days: string[] = []): AchievementContext => ({ states, progress: { ...emptyProgress(), days }, today: '2027-01-31' })
  const earned = (c: AchievementContext) => allAchievements().filter((a) => a.check(c)).map((a) => a.id)
  const done = play('jy_merry', 7, { keep: true })
  const january = Array.from({ length: 31 }, (_, i) => addDays('2027-01-01', i))

  it('awards A new year begun for finishing', () => {
    expect(earned(ctx([done]))).toContain('finish-newyear')
    expect(earned(ctx([{ ...done, finished: false }]))).not.toContain('finish-newyear')
  })

  it('awards Every page on its day only for all 31 days at the desk', () => {
    expect(everyJanuaryPageOnItsDay(done, january)).toBe(true)
    expect(everyJanuaryPageOnItsDay(done, january.slice(1))).toBe(false)
    expect(earned(ctx([done], january))).toContain('jy-every-page')
    expect(earned(ctx([done], january.slice(0, 30)))).not.toContain('jy-every-page')
  })

  it('awards Every resolution kept', () => {
    expect(earned(ctx([done]))).toContain('jy-resolutions')
    expect(earned(ctx([{ ...done, flags: [] }]))).not.toContain('jy-resolutions')
  })

  it('awards Back next January for runs in two different years', () => {
    const next = { ...done, startDate: '2028-01-01' }
    expect(januaryYears([done, done])).toBe(1)
    expect(earned(ctx([done, next]))).toContain('jy-back-next-year')
  })
})
