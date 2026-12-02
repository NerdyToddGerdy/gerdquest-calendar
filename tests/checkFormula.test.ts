import { describe, expect, it } from 'vitest'
import { checkFormula, checkMods, signed } from '@questender/engine/checks'
import { heroDef } from '@questender/engine/content'
import { createHero, stat } from '@questender/engine/hero'

describe('check formula on options', () => {
  const wren = createHero(heroDef('wren')) // Str +2, Int −1, Steadfast +2 on 'physical'

  it('shows the trait and its bonus', () => {
    expect(checkFormula(wren, { trait: 'str' })).toBe(`d20 + Strength (+${stat(wren, 'str')})`)
    expect(checkFormula(wren, { trait: 'int' })).toBe('d20 + Intellect (−1)')
  })

  it('adds a matching passive ability with its bonus', () => {
    expect(checkFormula(wren, { trait: 'str', tags: ['physical'] })).toBe(`d20 + Strength (+${stat(wren, 'str')}) + Steadfast (+2)`)
    expect(checkFormula(wren, { trait: 'str', tags: ['lore'] })).not.toContain('Steadfast')
  })

  it('adds situational upgrades and curses, as the roll does', () => {
    const wenna = { ...createHero(heroDef('er_wenna')), inventory: { er_mule: 1 }, cursed: true }
    expect(checkFormula(wenna, { trait: 'wis', tags: ['travel'] })).toBe(
      `d20 + Wisdom (+${stat(wenna, 'wis')}) + Cursed (−1) + Trailwise (+2) + Pack Mule (+2)`,
    )
    expect(checkMods(wenna, { trait: 'wis', tags: ['travel'] }).map((m) => m.label)).toEqual(['Wisdom', 'Cursed', 'Trailwise', 'Pack Mule'])
  })

  it('signs numbers with a true minus', () => {
    expect([signed(3), signed(0), signed(-2)]).toEqual(['+3', '+0', '−2'])
  })
})
