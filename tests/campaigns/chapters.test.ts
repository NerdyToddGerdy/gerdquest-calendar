// Chapter campaigns with legacy (a `legacy` list): every chapter ends in one of
// two remembered outcomes, decided by its boss or by a choice after it, and
// later chapters look back on both. Written per style, so every chapter
// campaign to come is checked the same way.
import { describe, expect, it } from 'vitest'
import { allAchievements, type AchievementContext } from '@questender/engine/achievements'
import { emptyProgress } from '@questender/engine/progress'
import { fatalFightLegacy, reduce } from '@questender/engine/state'
import type { Campaign, Effect } from '@questender/engine/types'
import { legacyLabel } from '../../src/ui/legacyLabel'
import { campaignsWhere } from '../helpers/content'
import { newRun, playRun } from '../helpers/play'

const CHAPTERED = campaignsWhere(() => true).filter((c) => c.legacy?.length)
const named = (cs: Campaign[]) => cs.map((c) => [c.id, c] as const)
const legacyOf = (effects: Effect[] | undefined) => (effects ?? []).flatMap((e) => (e.type === 'legacy' ? [e.id] : []))

describe.each(named(CHAPTERED))('%s: chapters', (id, c) => {
  const written = c.chaptersWritten ?? Math.max(...c.legacy!.map((l) => l.chapter))
  const chapters = Array.from({ length: written }, (_, i) => i + 1)
  const marks = (ch: number) => c.legacy!.filter((l) => l.chapter === ch).map((l) => l.id)
  /** Where each chapter's outcome is decided: [page index, 'boss' | 'choice']. */
  const decided = chapters.map((ch) => {
    const mine = new Set(marks(ch))
    const i = c.pages.findIndex((p) => [...legacyOf(p.combat?.win), ...legacyOf(p.combat?.lose), ...p.steps.flatMap((st) => st.options.flatMap((o) => legacyOf(o.effects)))].some((m) => mine.has(m)))
    return { ch, i, how: c.pages[i]?.combat?.win?.some((e) => e.type === 'legacy') ? ('boss' as const) : ('choice' as const) }
  })

  it('says in its catalog entry how much is written and how much is planned', () => {
    expect(written).toBeGreaterThan(0)
    if (c.chaptersPlanned) expect(written).toBeLessThanOrEqual(c.chaptersPlanned)
  })

  it('has a named outcome to win and one to lose for every chapter written', () => {
    for (const ch of chapters) {
      expect(marks(ch), `chapter ${ch}`).toHaveLength(2)
      for (const l of c.legacy!.filter((x) => x.chapter === ch)) expect(l.name && l.text, l.id).toBeTruthy()
    }
  })

  it('decides each chapter on one page, in chapter order: a boss win or loss, or one choice after the boss', () => {
    expect(decided.map((d) => d.i).every((i, k, a) => i >= 0 && (k === 0 || i > a[k - 1]))).toBe(true)
    for (const { ch, i, how } of decided) {
      const [win, loss] = marks(ch)
      const p = c.pages[i]
      if (how === 'boss') {
        expect(legacyOf(p.combat!.win), p.id).toEqual([win])
        expect(legacyOf(p.combat!.lose), p.id).toEqual([loss])
        continue
      }
      expect(p.combat, p.id).toBeUndefined()
      const steps = p.steps.filter((st) => st.options.some((o) => legacyOf(o.effects).length))
      expect(steps, p.id).toHaveLength(1)
      expect(steps[0].options.map((o) => legacyOf(o.effects))).toEqual([[win], [loss]])
      expect(steps[0].options[0].requires, p.id).toBeUndefined()
    }
  })

  it('looks back on both outcomes of every chapter later on', () => {
    const asked = new Set(c.pages.flatMap((p) => p.steps.flatMap((st) => st.options.flatMap((o) => (o.requires ? [o.requires.replace(/^!/, '')] : [])))))
    for (const ch of chapters.slice(0, -1)) for (const m of marks(ch)) expect(asked.has(m), m).toBe(true)
  })

  it('records exactly one outcome per chapter in a run, following the choice where there is one', () => {
    const first = playRun(id, { policy: 'first', seed: 3 })
    const second = playRun(id, { policy: 'second', seed: 3 })
    for (const run of [first, second]) {
      expect(run.finished).toBe(true)
      expect(run.legacy!.map((m) => c.legacy!.find((l) => l.id === m)!.chapter)).toEqual(chapters)
    }
    for (const { ch, how } of decided) {
      if (how !== 'choice') continue
      expect(first.legacy![ch - 1]).toBe(marks(ch)[0])
      expect(second.legacy![ch - 1]).toBe(marks(ch)[1])
    }
    // Seeing both roads of a chapter is an achievement of the campaign.
    const ctx: AchievementContext = { states: [first, second], progress: { ...emptyProgress(), marks: [...first.legacy!, ...second.legacy!] }, today: '2030-01-01' }
    const own = allAchievements().filter((a) => a.campaign === id)
    expect(own.filter((a) => !a.check(ctx)).map((a) => a.id)).toEqual([])
  }, 120_000)

  it('still records an outcome when the hero falls to a chapter boss', () => {
    const boss = decided.find((d) => d.how === 'boss')!
    let s = newRun(id, { seed: 5 })
    s = { ...s, dayIndex: boss.i, hero: { ...s.hero!, hp: 1 }, progress: { ...s.progress, steps: c.pages[boss.i].steps.map(() => null), results: c.pages[boss.i].steps.map(() => null) } }
    for (let g = 0; g < 200 && !s.legacy?.length; g++) {
      if (s.pending) s = reduce(s, { type: 'CONFIRM' })
      else if (s.progress.combat?.done) break
      else s = reduce(s, { type: 'ROLL_ROUND' })
    }
    expect(marks(boss.ch)).toContain(s.legacy?.[0])
  })

  it('labels a locked option with its chapter only, never the outcome the player missed', () => {
    const s = newRun(id)
    for (const l of c.legacy!) {
      expect(legacyLabel(s, l.id, true)).toBe(`Needs a different Chapter ${l.chapter} ending`)
      expect(legacyLabel(s, l.id, true)).not.toContain(l.name)
      expect(legacyLabel(s, l.id, false)).toBe(`Legacy: ${l.name}`)
    }
  })

  it('never shows a story flag\'s id on a gated option', () => {
    const s = newRun(id)
    for (const requires of ['some_flag', '!some_flag', 'some_*>=3'])
      for (const locked of [true, false]) expect(legacyLabel(s, requires, locked)).toMatch(/^(Depends on|Because of) what you did earlier$/)
  })
})

describe('legacy on a fatal fight', () => {
  // The last foe can fall the same round the hero drops: the fight is won, so only
  // the win list's marks apply (never the lose mark, and no other win effects).
  const combat = {
    win: [{ type: 'legacy', id: 'm_win' }, { type: 'glint', amount: 50 }] as Effect[],
    lose: [{ type: 'legacy', id: 'm_loss' }, { type: 'glint', amount: 7 }] as Effect[],
  }

  it('records only the lose list’s marks when the fight is lost', () => {
    expect(fatalFightLegacy(combat, false)).toEqual([{ type: 'legacy', id: 'm_loss' }])
  })

  it('records only the win list’s marks when the fight is won on the round the hero falls', () => {
    expect(fatalFightLegacy(combat, true)).toEqual([{ type: 'legacy', id: 'm_win' }])
    expect(fatalFightLegacy({}, true)).toEqual([])
  })
})
