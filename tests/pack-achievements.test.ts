// @vitest-environment node
// Pack format 3 (campaign studio): page images and achievements as data. Uses
// a test-only campaign built from the tutorial's pages (one of every kind), so
// nothing here depends on any written story.
import { describe, expect, it } from 'vitest'
import { campaign, registerCampaign } from '@questender/engine/campaign'
import { KNOWN_IDS } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { achievementDef, allAchievements, newlyEarned, unlockMet } from '@questender/engine/achievements'
import { meetsRequirement } from '@questender/engine/state'
import { emptyProgress } from '@questender/engine/progress'
import { PackError, parsePack } from '@questender/engine/packSchema'
import type { Campaign, GameState, PackAchievement } from '@questender/engine/types'
import { imageUrl } from '../src/ui/imageUrl'
import { playRun } from './helpers/play'

const json = <T>(x: T): T => JSON.parse(JSON.stringify(x))
const KEY = `img/${'a'.repeat(64)}.webp`

// Registers the bundled campaigns, the tutorial among them.
void BUNDLED_CATALOG
const base = json(campaign('tutorial'))
const fightPage = base.pages.find((p) => p.combat)!
const first = base.pages[0]

const ACH: PackAchievement[] = [
  { id: 'first-page', name: 'Turned', hint: 'Finish the first page.', text: 'One down.', when: { kind: 'page', page: first.id } },
  { id: 'flagged', name: 'Noted', hint: 'Make a mark.', text: 'Marked.', when: { kind: 'flag', id: 'studio_mark' } },
  { id: 'fighter', name: 'Fighter', hint: 'Win a fight.', text: 'Won.', when: { kind: 'fightsWon', n: 1 } },
  { id: 'three', name: 'Three days', hint: 'Play three pages.', text: 'Three.', when: { kind: 'daysPlayed', n: 3 } },
  { id: 'done', name: 'Done', hint: 'Finish it.', text: 'Finished.', when: { kind: 'finish' } },
]

/** The test campaign: the tutorial's pages, a picture and a flag on page 1, and achievements of every kind but legacy. */
function studioPack(): Campaign {
  const c = json(base)
  c.pages[0].image = { key: KEY, alt: 'A desk by a window' }
  for (const o of c.pages[0].steps[0].options) o.effects = [...(o.effects ?? []), { type: 'flag', id: 'studio_mark' }]
  return { ...c, id: 'studiotest', title: 'Studio test', tutorial: undefined, packFormat: 3, achievements: ACH }
}

const pack = studioPack()
registerCampaign(pack)

describe('pack schema: images and achievements', () => {
  it('accepts a studio pack', () => {
    expect(() => parsePack(json(pack), KNOWN_IDS, 'studiotest')).not.toThrow()
  })

  it('refuses an image that is not an uploaded key (no outside URLs)', () => {
    for (const key of ['https://example.com/a.webp', 'img/abc.webp', `img/${'a'.repeat(64)}.png`, `../img/${'a'.repeat(64)}.webp`]) {
      const c = json(pack)
      c.pages[0].image = { key, alt: 'x' }
      expect(() => parsePack(c, KNOWN_IDS, 'studiotest'), key).toThrow(PackError)
    }
  })

  it('needs alt text for an image', () => {
    const c = json(pack)
    c.pages[0].image = { key: KEY, alt: '' }
    expect(() => parsePack(c, KNOWN_IDS, 'studiotest')).toThrow(PackError)
  })

  it('asks for packFormat 3 when a pack uses images or achievements', () => {
    const c = { ...json(pack), packFormat: 2 }
    expect(() => parsePack(c, KNOWN_IDS, 'studiotest')).toThrow(/page images and achievements need packFormat 3/)
  })

  it('refuses achievements nothing in the pack can unlock', () => {
    const bad: PackAchievement[] = [
      { ...ACH[0], id: 'a', when: { kind: 'page', page: 'nope' } },
      { ...ACH[0], id: 'b', when: { kind: 'flag', id: 'never_set' } },
      { ...ACH[0], id: 'c', when: { kind: 'legacy', id: 'never_given' } },
      { ...ACH[0], id: 'd', when: { kind: 'daysPlayed', n: 999 } },
      { ...ACH[0], id: 'e', when: { kind: 'fightsWon', n: 999 } },
      { ...ACH[0], id: 'e', when: { kind: 'finish' } },
    ]
    try {
      parsePack({ ...json(pack), achievements: bad }, KNOWN_IDS, 'studiotest')
      expect.unreachable()
    } catch (e) {
      const p = (e as PackError).problems
      const fights = pack.pages.filter((x) => x.combat || x.dogfight).length
      expect(p).toEqual([
        'achievement e: duplicate id',
        'achievement a: no page "nope"',
        'achievement b: no page sets flag "never_set"',
        'achievement c: no page gives legacy mark "never_given"',
        `achievement d: needs 999 pages but the campaign has ${pack.pages.length}`,
        `achievement e: needs 999 fights won but the campaign has ${fights} fight page${fights === 1 ? '' : 's'}`,
      ])
    }
  })

  it('counts a fight page\'s won flag as one an achievement can wait for', () => {
    const c = { ...json(pack), achievements: [{ ...ACH[0], when: { kind: 'flag' as const, id: `won:${fightPage.id}` } }] }
    expect(() => parsePack(c, KNOWN_IDS, 'studiotest')).not.toThrow()
  })
})

describe('achievements as data', () => {
  it('are on the shelf under <campaign>:<id>, with their campaign', () => {
    for (const a of ACH) expect(achievementDef(`studiotest:${a.id}`)).toMatchObject({ name: a.name, hint: a.hint, campaign: 'studiotest' })
    expect(new Set(allAchievements().map((a) => a.id)).size).toBe(allAchievements().length)
  })

  it('unlock at their points as a run goes on', () => {
    const met = (s: GameState) => ACH.filter((a) => unlockMet(s, a.when)).map((a) => a.id)
    const start = playRun('studiotest', { stopAtPage: 0 })
    expect(met(start)).toEqual([])
    const afterTwo = playRun('studiotest', { stopAtPage: 2 })
    expect(met(afterTwo)).toEqual(expect.arrayContaining(['first-page', 'flagged']))
    expect(met(afterTwo)).not.toContain('three')
    expect(met(afterTwo)).not.toContain('done')
    const end = playRun('studiotest')
    expect(end.finished).toBe(true)
    // The bot may lose the fight; everything else is certain.
    expect(met(end)).toEqual(expect.arrayContaining(['first-page', 'flagged', 'three', 'done']))
    expect(met(end).includes('fighter')).toBe((end.flags ?? []).includes(`won:${fightPage.id}`))
  })

  it('are earned through the shelf like any other achievement', () => {
    const end = playRun('studiotest')
    const earned = newlyEarned({ states: [end], progress: emptyProgress(), today: '2030-01-01' })
    expect(earned).toEqual(expect.arrayContaining(['studiotest:first-page', 'studiotest:done']))
  })
})

describe('page images', () => {
  it('resolve only on the assets host, and only for uploaded keys', () => {
    expect(imageUrl(KEY, 'https://assets.example')).toBe(`https://assets.example/${KEY}`)
    expect(imageUrl(KEY, null)).toBeNull()
    expect(imageUrl('https://evil.example/x.webp', 'https://assets.example')).toBeNull()
  })
})

describe('counting flags and coming back in another year', () => {
  /** The test pack with page 1's options setting flags count_a, count_b (and page 2's count_c), and `extra` achievements. */
  const counted = (extra: PackAchievement[], requires?: string) => {
    const c = json(pack)
    c.id = 'studiocount'
    c.pages[0].steps[0].options.forEach((o, i) => (o.effects = [...(o.effects ?? []), { type: 'flag', id: `count_${'ab'[i % 2]}` }]))
    c.pages[1].steps[0].options[0].effects = [...(c.pages[1].steps[0].options[0].effects ?? []), { type: 'flag', id: 'count_c' }]
    if (requires) c.pages[2].steps[0].options[0].requires = requires
    c.achievements = [...ACH, ...extra]
    return c
  }
  const problems = (c: unknown) => {
    try {
      parsePack(c, KNOWN_IDS)
      return []
    } catch (e) {
      return (e as PackError).problems
    }
  }

  it('a counted requirement needs that many flags or marks with the prefix, and "!" asks for fewer', () => {
    const s = { legacy: ['count_x'], flags: ['count_a', 'count_b', 'other'] }
    expect(meetsRequirement(s, 'count_*>=3')).toBe(true)
    expect(meetsRequirement(s, 'count_*>=4')).toBe(false)
    expect(meetsRequirement(s, '!count_*>=4')).toBe(true)
    expect(meetsRequirement({ legacy: [], flags: ['count_a', 'count_a'] }, 'count_*>=2')).toBe(false)
    // A plain flag still means that flag.
    expect(meetsRequirement(s, 'count_a')).toBe(true)
  })

  it('the pack check refuses a count its pages can never reach, or a malformed one', () => {
    expect(problems(counted([], 'count_*>=3'))).toEqual([])
    expect(problems(counted([], 'count_*>=4')).join('\n')).toMatch(/needs 4 flags starting "count_" but the pages set 3/)
    expect(problems(counted([], 'count_*>3')).join('\n')).toMatch(/isn't a count: write <prefix>\*>=<n>/)
  })

  it('a flagCount achievement unlocks at that many flags, and must be reachable', () => {
    const two: PackAchievement = { id: 'two-counts', name: 'Two', hint: 'Set two.', text: 'Two.', when: { kind: 'flagCount', prefix: 'count_', n: 2 } }
    expect(problems(counted([two]))).toEqual([])
    expect(problems(counted([{ ...two, when: { kind: 'flagCount', prefix: 'count_', n: 4 } }])).join('\n')).toMatch(/achievement two-counts: needs 4 flags/)
    const run = { flags: ['count_a'] } as GameState
    expect(unlockMet(run, two.when)).toBe(false)
    expect(unlockMet({ ...run, flags: ['count_a', 'count_c'] }, two.when)).toBe(true)
  })

  it('a seasons achievement needs a seasonal campaign, and runs started in that many years', () => {
    const back: PackAchievement = { id: 'back-again', name: 'Back again', hint: 'Come back next year.', text: 'Again.', when: { kind: 'seasons', n: 2 } }
    expect(problems(counted([back])).join('\n')).toMatch(/achievement back-again: only a seasonal campaign/)
    const seasonal = { ...counted([back]), id: 'studioseason', season: { month: 4, label: 'April event' } }
    expect(problems(seasonal).filter((p) => p.includes('back-again'))).toEqual([])
    registerCampaign(parsePack(seasonal, KNOWN_IDS))
    const def = achievementDef('studioseason:back-again')!
    const run = (startDate: string) => ({ campaignId: 'studioseason', startDate }) as GameState
    const ctx = (states: GameState[]) => ({ states, progress: emptyProgress(), today: '2030-01-01' })
    expect(def.check(ctx([run('2027-04-01'), run('2027-04-01')]))).toBe(false)
    expect(def.check(ctx([run('2027-04-01'), run('2028-04-01')]))).toBe(true)
  })
})
