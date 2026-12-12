// What every campaign must do, whatever its style. Each check runs for every
// bundled campaign (the tutorial has its own suite), so a new campaign is
// covered the moment it is in the catalog.
import { beforeAll, describe, expect, it } from 'vitest'
import { pageTotal } from '@questender/engine/campaign'
import { canAdvance, recapFor, reduce } from '@questender/engine/state'
import { unlockMet } from '@questender/engine/achievements'
import { ability, heroDef } from '@questender/engine/content'
import type { Campaign } from '@questender/engine/types'
import { campaignTheme } from '../../src/ui/campaignThemes'
import { campaignScenes, loadAllCampaignArt, loadedScene, sceneCampaign } from '../../src/ui/sceneArt'
import { campaignsWhere, heroFirstName, levelUpsForChosenHero, textsOf, WEEKDAY_WORDS } from '../helpers/content'
import { finishPage, newRun, playRun } from '../helpers/play'

const ALL = campaignsWhere(() => true)
const named = (cs: Campaign[]) => cs.map((c) => [c.id, c] as const)

beforeAll(async () => {
  await loadAllCampaignArt()
})

describe.each(named(ALL))('%s: pages', (_id, c) => {
  it('has unique page ids, and as many pages as its catalog entry says', () => {
    expect(new Set(c.pages.map((p) => p.id)).size).toBe(c.pages.length)
    expect(c.pages.length - (c.season?.leapDayPage ? 1 : 0)).toBe(c.pageCount)
  })

  it('never names a weekday (weekdays come from the real calendar)', () => {
    for (const p of c.pages) for (const t of textsOf(p)) expect(t, p.id).not.toMatch(WEEKDAY_WORDS)
  })

  it('never names a hero the player might be playing, when the player picks the hero', () => {
    if (c.startHero || !c.heroIds?.length) return
    const names = new RegExp(`\\b(${c.heroIds.map(heroFirstName).join('|')})\\b`)
    for (const p of c.pages) for (const t of textsOf(p)) expect(t, p.id).not.toMatch(names)
  })
})

describe.each(named(ALL))('%s: achievements as data', (id, c) => {
  it('earns each of its own achievements in some run', () => {
    const own = c.achievements ?? []
    if (!own.length) return
    // Greedy runs chase flags and legacy marks; a few seeds and heroes cover what dice decide.
    const runs = [1, 2, 3, 4, 5].flatMap((seed) => (c.heroIds ?? [undefined]).map((_, heroIndex) => playRun(id, { seed, heroIndex, policy: 'greedy' })))
    for (const a of own) expect(runs.some((s) => unlockMet(s, a.when)), a.id).toBe(true)
  })
})

describe.each(named(ALL))('%s: scenes', (id, c) => {
  const own = campaignScenes(id)

  it('draws every scene it uses: its own art, or the classic scenes', () => {
    for (const p of c.pages) {
      const owner = sceneCampaign(p.scene)
      expect(owner === undefined || owner === id, `${p.id}: ${p.scene}`).toBe(true)
      if (owner) expect(loadedScene(p.scene), p.scene).toBeDefined()
    }
  })

  it('uses every scene it has art for (on a page or its card)', () => {
    const used = new Set<string | undefined>([...c.pages.map((p) => p.scene), campaignTheme(id)?.scene])
    for (const s of own) expect(used.has(s), s).toBe(true)
  })
})

describe.each(named(ALL.filter((c) => c.heroIds?.length)))('%s: heroes', (_id, c) => {
  const top = 1 + levelUpsForChosenHero(c)

  it(`levels every hero to exactly the number of level-ups on offer (${top})`, () => {
    for (const h of c.heroIds!) {
      const levels = heroDef(h).levels
      for (let l = 2; l <= top; l++) expect(levels[l], `${h} level ${l}`).toBeDefined()
      expect(Math.max(...Object.keys(levels).map(Number)), h).toBe(top)
    }
  })

  it('never gives a hero the same ability twice', () => {
    for (const h of c.heroIds!) {
      const def = heroDef(h)
      const all = [...def.abilities, ...Object.values(def.levels).flatMap((l) => (l.ability ? [l.ability] : []))]
      for (const a of all) expect(() => ability(a), a).not.toThrow()
      expect(new Set(all).size, h).toBe(all.length)
    }
  })

  it.each(c.heroIds!.map((h, i) => [h, i] as const))('plays to the end as %s', (heroId, heroIndex) => {
    const s = playRun(c.id, { heroIndex, seed: 11 + heroIndex })
    expect(s.finished).toBe(true)
    expect(s.hero!.defId).toBe(heroId)
    expect(s.hero!.level).toBe(top)
    expect(s.journal).toHaveLength(pageTotal(c, s.startDate))
    expect(JSON.parse(JSON.stringify(s))).toEqual(s)
  }, 60_000)
})

describe.each(named(ALL))('%s: recap', (_id, c) => {
  it('recaps how the last page ended, without the option label or roll, whenever that page left any story', () => {
    let s = newRun(c.id)
    for (let guard = 0; guard < 400 && !s.finished; guard++) {
      s = finishPage(s)
      if (!canAdvance(s)) break
      const page = c.pages[s.dayIndex]
      s = reduce(s, { type: 'NEXT_DAY', today: '2099-12-31' })
      if (s.journal.at(-1)?.page !== s.dayIndex - 1) break
      const told = page.steps.length > 0 || page.combat || page.dogfight
      if (!told || s.journal.at(-1)!.lines.length === 0) continue
      const recap = recapFor(s)
      expect(recap, page.id).toBeTruthy()
      expect(recap, page.id).not.toMatch(/You rolled|automatic failure/)
    }
  }, 60_000)
})
