// Page openings: every page carries the story on from the one before it.
// Rules (for every bundled campaign):
//   - every page after the first has an opening, ending in a default line;
//   - after a fight (or dogfight), the opening reacts to how it went;
//   - an opening's condition only refers to something an earlier page can set;
//   - an opening never names a hero the player might be playing.
import { describe, expect, it } from 'vitest'
import { campaign } from '@questender/engine/campaign'
import { heroDef } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { fightFlag, initialState, openingFor, reduce, recapFor } from '@questender/engine/state'
import type { Campaign, Day, Effect } from '@questender/engine/types'

/** Every bundled campaign: a new campaign must come with openings. */
const COVERED = BUNDLED_CATALOG.map((e) => e.id)

function effectsOf(p: Day): Effect[] {
  const out: Effect[] = []
  for (const st of p.steps) for (const o of st.options) {
    out.push(...(o.effects ?? []))
    for (const b of o.bands ?? []) out.push(...(b.effects ?? []))
  }
  for (const f of [p.combat, p.dogfight]) if (f) out.push(...(f.win ?? []), ...(f.lose ?? []))
  return out
}

/** First names of every hero a player of this campaign could be playing. */
function heroNames(c: Campaign): string[] {
  const ids = new Set([...(c.heroIds ?? []), ...(c.startHero && c.heroIds?.includes(c.startHero) ? [c.startHero] : [])])
  return [...ids].map((id) => heroDef(id).name.split(' ')[0])
}

describe.each(COVERED)('%s openings', (id) => {
  const c = campaign(id)

  it('opens every page after the first, with a default line last', () => {
    for (let i = 1; i < c.pages.length; i++) {
      const o = c.pages[i].opening
      expect(o?.length, `${c.pages[i].id} ${c.pages[i].title}`).toBeGreaterThan(0)
      expect(o!.at(-1)!.if, `${c.pages[i].id} default`).toBeUndefined()
      for (const x of o!) expect(x.text.trim().length, c.pages[i].id).toBeGreaterThan(20)
    }
  })

  it('reacts to how the previous page’s fight went', () => {
    for (let i = 1; i < c.pages.length; i++) {
      const prev = c.pages[i - 1]
      if (!prev.combat && !prev.dogfight) continue
      const conds = (c.pages[i].opening ?? []).map((o) => o.if)
      expect(conds.some((x) => x === fightFlag(prev.id, true) || x === fightFlag(prev.id, false)), `${c.pages[i].id} after ${prev.title}`).toBe(true)
    }
  })

  it('only refers to fights, flags and marks from earlier pages', () => {
    const known = new Set<string>()
    c.pages.forEach((p) => {
      for (const o of p.opening ?? []) {
        if (!o.if) continue
        const cond = o.if.replace(/^!/, '')
        expect(known.has(cond), `${p.id}: "${o.if}"`).toBe(true)
      }
      if (p.combat || p.dogfight) [true, false].forEach((w) => known.add(fightFlag(p.id, w)))
      for (const e of effectsOf(p)) if (e.type === 'flag' || e.type === 'legacy') known.add(e.id)
    })
  })

  it('never names a hero the player might be playing', () => {
    const names = heroNames(c)
    for (const p of c.pages) for (const o of p.opening ?? []) {
      for (const n of names) expect(o.text, `${p.id} names ${n}`).not.toMatch(new RegExp(`\\b${n}\\b`))
    }
  })
})

describe('openings and recap in play', () => {
  it('picks the opening from the previous fight, and recaps how it ended', () => {
    const c = campaign('santa')
    let s = reduce(initialState(), { type: 'NEW_GAME', seed: 3, campaignId: 'santa', heroId: 'ss_rowan', startDate: '2026-12-01' })
    expect(openingFor(s, c.pages[0])).toBeNull()
    expect(recapFor(s)).toBeNull()
    s = { ...s, dayIndex: 3, journal: [{ page: 2, date: '2026-12-03', lines: ['Hushlings! Shout as loud as you can. They hate it.', c.pages[2].combat!.winText, 'You gain 3 glint.'] }], flags: [fightFlag('ss-3', true)] }
    expect(openingFor(s, c.pages[3])).toMatch(/half the village comes out/)
    expect(recapFor(s)).toBe(c.pages[2].combat!.winText)
    expect(openingFor({ ...s, flags: [fightFlag('ss-3', false)] }, c.pages[3])).toMatch(/hoarse and whispering/)
  })

  it('reads an older run’s fight outcome from its journal when no flag was recorded', () => {
    const c = campaign('santa')
    const base = reduce(initialState(), { type: 'NEW_GAME', seed: 3, campaignId: 'santa', heroId: 'ss_rowan', startDate: '2026-12-01' })
    const at = (line: string, flags?: string[]) => ({ ...base, dayIndex: 3, flags, journal: [{ page: 2, date: '2026-12-03', lines: [line] }] })
    expect(openingFor(at(c.pages[2].combat!.winText), c.pages[3])).toMatch(/half the village comes out/)
    expect(openingFor(at(c.pages[2].combat!.loseText), c.pages[3])).toMatch(/hoarse and whispering/)
    // A recorded flag wins over the journal.
    expect(openingFor(at(c.pages[2].combat!.winText, [fightFlag('ss-3', false)]), c.pages[3])).toMatch(/hoarse and whispering/)
  })

  it('records won:/lost: for a fight page when it is left', () => {
    let s = reduce(initialState(), { type: 'NEW_GAME', seed: 5, campaignId: 'santa', heroId: 'ss_rowan', startDate: '2026-12-01' })
    for (let g = 0; g < 400 && s.dayIndex < 3; g++) {
      if (s.pending) s = reduce(s, { type: 'CONFIRM' })
      else if (s.progress.steps.some((x) => x === null)) s = reduce(s, { type: 'CHOOSE', step: s.progress.steps.findIndex((x) => x === null), option: 0 })
      else {
        const r = reduce(s, { type: 'ROLL_ROUND' })
        s = r !== s ? r : reduce(s, { type: 'NEXT_DAY', today: '2026-12-31' })
      }
    }
    expect(s.dayIndex).toBe(3)
    expect(s.flags?.filter((f) => f.endsWith(':ss-3'))).toHaveLength(1)
    expect(s.flags?.some((f) => f.endsWith(':ss-1') || f.endsWith(':ss-2'))).toBe(false)
  })
})
