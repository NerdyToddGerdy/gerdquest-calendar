// Campaigns with gated choices: options that need (or rule out) a flag or a
// legacy mark from earlier in the run. Whatever a player did before, every step
// still has a way through, and a step written in versions shows exactly one.
import { describe, expect, it } from 'vitest'
import { meetsRequirement, optionShown, reduce } from '@questender/engine/state'
import type { Campaign, GameState } from '@questender/engine/types'
import { campaignsWhere, effectsOf } from '../helpers/content'
import { newRun } from '../helpers/play'

const GATED = campaignsWhere(() => true).filter((c) => c.pages.some((p) => p.steps.some((st) => st.options.some((o) => o.requires))))
const named = (cs: Campaign[]) => cs.map((c) => [c.id, c] as const)

/** The flags and marks each page can set: flag and legacy effects, and the won:/lost: a fight page records. */
function setsAt(c: Campaign): Map<string, number> {
  const at = new Map<string, number>()
  const add = (id: string, i: number) => !at.has(id) && at.set(id, i)
  c.pages.forEach((p, i) => {
    for (const e of effectsOf(p)) if (e.type === 'flag' || e.type === 'legacy') add(e.id, i)
    if (p.combat || p.dogfight) for (const k of ['won', 'lost']) add(`${k}:${p.id}`, i)
  })
  return at
}

/** A spread of earlier histories: nothing, everything, and a few seeded mixes. */
function histories(ids: string[]): Pick<GameState, 'legacy' | 'flags'>[] {
  let seed = 7
  const coin = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) & 1) === 1
  const mixes = Array.from({ length: 12 }, () => ids.filter(coin))
  return [[], ids, ...mixes].map((set) => ({ legacy: set, flags: set }))
}

describe.each(named(GATED))('%s: gated choices', (_id, c) => {
  const at = setsAt(c)
  const states = histories([...at.keys()])

  it('only asks for flags and marks an earlier page can set', () => {
    c.pages.forEach((p, i) => {
      for (const st of p.steps) for (const o of st.options) {
        if (!o.requires) continue
        const id = o.requires.replace(/^!/, '')
        expect(at.has(id), `${p.id}: ${o.requires} is never set`).toBe(true)
        expect(at.get(id)!, `${p.id}: ${o.requires} is set too late`).toBeLessThan(i)
      }
    })
  })

  it('never leaves a step without an open option, whatever happened earlier', () => {
    for (const s of states) for (const p of c.pages) for (const st of p.steps) {
      expect(st.options.some((o) => optionShown(s, o) && meetsRequirement(s, o.requires)), `${p.id}: ${st.title ?? ''}`).toBe(true)
    }
  })

  it('shows exactly one version of a step written in versions', () => {
    for (const s of states) for (const p of c.pages) for (const st of p.steps) {
      if (!st.options.every((o) => o.requires && o.hideLocked)) continue
      expect(st.options.filter((o) => optionShown(s, o)), `${p.id}: ${st.title ?? ''}`).toHaveLength(1)
    }
  })

  it('refuses a gated option without its requirement, and takes it with one', () => {
    const page = c.pages.findIndex((p) => p.steps.some((st) => st.options.some((o) => o.requires && !o.requires.startsWith('!'))))
    const step = c.pages[page].steps.findIndex((st) => st.options.some((o) => o.requires && !o.requires.startsWith('!')))
    const option = c.pages[page].steps[step].options.findIndex((o) => o.requires && !o.requires.startsWith('!'))
    const need = c.pages[page].steps[step].options[option].requires!
    const start = newRun(c.id)
    const blank = { ...start.progress, steps: c.pages[page].steps.map(() => null), results: c.pages[page].steps.map(() => null) }
    const at = (have: string[]): GameState => ({ ...start, dayIndex: page, legacy: have, flags: have, progress: blank })

    const blocked = reduce(at([]), { type: 'CHOOSE', step, option })
    expect(blocked.progress.steps[step]).toBeNull()
    expect(blocked.pending).toBeNull()
    const allowed = reduce(at([need]), { type: 'CHOOSE', step, option })
    expect(allowed.progress.steps[step] === option || allowed.pending !== null).toBe(true)
  })
})

describe('requirements', () => {
  it('match marks and flags, and negated ones', () => {
    expect(meetsRequirement({ legacy: [] }, undefined)).toBe(true)
    expect(meetsRequirement({ legacy: ['a'] }, 'a')).toBe(true)
    expect(meetsRequirement({ legacy: [], flags: ['a'] }, 'a')).toBe(true)
    expect(meetsRequirement({ legacy: [] }, 'a')).toBe(false)
    expect(meetsRequirement({}, '!a')).toBe(true)
    expect(meetsRequirement({ legacy: ['a'] }, '!a')).toBe(false)
  })
})
