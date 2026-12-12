// @vitest-environment node
// Pack format 3 (campaign studio): page images and achievements as data. Uses
// a test-only campaign built from the tutorial's pages (one of every kind), so
// nothing here depends on any written story.
import { describe, expect, it } from 'vitest'
import { campaign, registerCampaign } from '@questender/engine/campaign'
import { KNOWN_IDS } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { achievementDef, allAchievements, newlyEarned, unlockMet } from '@questender/engine/achievements'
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
