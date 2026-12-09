// Carried luck tokens: the `reroll` item kind. Spend one to reroll a d20 you
// can see; you can't carry more than the item says. Runs for every bundled
// campaign whose pack has one, so a new campaign with luck tokens is covered
// with no new test code.
import { describe, expect, it } from 'vitest'
import { item } from '@questender/engine/content'
import { isD20 } from '@questender/engine/dice'
import { pendingSlots, reduce } from '@questender/engine/state'
import type { Campaign, GameState, ItemDef } from '@questender/engine/types'
import { campaignsWhere } from './helpers/content'
import { newRun } from './helpers/play'

type RerollItem = Extract<ItemDef, { kind: 'reroll' }>
const rerollItems = (c: Campaign) => (c.content?.items ?? []).filter((i): i is RerollItem => i.kind === 'reroll')
const WITH_LUCK = campaignsWhere(() => true).filter((c) => rerollItems(c).length > 0)
const named = (cs: Campaign[]) => cs.map((c) => [c.id, c] as const)

/** A run at page `index`, holding `n` of the item. */
function at(c: Campaign, index: number, id: string, n: number): GameState {
  const s = newRun(c.id)
  return { ...s, dayIndex: index, hero: { ...s.hero!, glint: 100, inventory: { ...s.hero!.inventory, [id]: n } } }
}

/** The first page with a check, and that option's place on it. */
function firstCheck(c: Campaign): { page: number; step: number; option: number } {
  for (const [page, p] of c.pages.entries()) for (const [step, st] of p.steps.entries()) {
    const option = st.options.findIndex((o) => o.check && !o.requires)
    if (option >= 0 && step === 0) return { page, step, option }
  }
  throw new Error(`${c.id} has no check on a first step`)
}

describe('pack format', () => {
  it('needs format 2 for a pack with a luck token, so older apps ask to update', () => {
    for (const c of WITH_LUCK) expect(c.packFormat ?? 1, c.id).toBeGreaterThanOrEqual(2)
  })
})

describe.each(named(WITH_LUCK))('%s: luck tokens', (_id, c) => {
  const it_ = rerollItems(c)[0]

  it('lets you carry at least one, and starts you with no more than you can carry', () => {
    expect(it_.carry).toBeGreaterThanOrEqual(1)
    for (const t of rerollItems(c)) expect(c.startItems?.[t.id] ?? 0).toBeLessThanOrEqual(t.carry)
  })

  it('rerolls a d20 check you can see, and is used up', () => {
    const { page, step, option } = firstCheck(c)
    let s = reduce(at(c, page, it_.id, 2), { type: 'CHOOSE', step, option })
    const slot = pendingSlots(s).find(isD20)!
    expect(slot).toBeDefined()
    s = reduce(s, { type: 'USE_ITEM', item: it_.id, slot: slot.id })
    expect(s.hero!.inventory[it_.id]).toBe(1)
    expect(s.log.some((l) => l.text.startsWith(`${item(it_.id).name}: rerolled`))).toBe(true)
  })

  it('does nothing with no roll to change', () => {
    const s = at(c, 0, it_.id, 1)
    expect(reduce(s, { type: 'USE_ITEM', item: it_.id })).toBe(s)
  })

  it('won’t sell you one more than you can carry', () => {
    const shop = c.pages.findIndex((p) => p.shop?.items.some((o) => o.id === it_.id))
    if (shop < 0) return
    const full = at(c, shop, it_.id, it_.carry)
    expect(reduce(full, { type: 'BUY', item: it_.id })).toBe(full)
    const room = at(c, shop, it_.id, it_.carry - 1)
    expect(reduce(room, { type: 'BUY', item: it_.id }).hero!.inventory[it_.id]).toBe(it_.carry)
  })

  it('turns away a gift of one more than you can carry', () => {
    const page = c.pages.findIndex((p) => p.steps[0]?.options.some((o) => !o.requires && !o.check && (o.effects ?? []).some((e) => e.type === 'item' && e.id === it_.id)))
    const banded = c.pages.findIndex((p) => p.steps[0]?.options.some((o) => !o.requires && o.check && (o.bands ?? []).every((b) => (b.effects ?? []).some((e) => e.type === 'item' && e.id === it_.id))))
    const where = page >= 0 ? page : banded
    if (where < 0) return
    const option = c.pages[where].steps[0].options.findIndex((o) => !o.requires && [...(o.effects ?? []), ...(o.bands ?? []).flatMap((b) => b.effects ?? [])].some((e) => e.type === 'item' && e.id === it_.id))
    let s = reduce(at(c, where, it_.id, it_.carry), { type: 'CHOOSE', step: 0, option })
    if (s.pending) s = reduce(s, { type: 'CONFIRM' })
    expect(s.hero!.inventory[it_.id]).toBe(it_.carry)
  })
})
