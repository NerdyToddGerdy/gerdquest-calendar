// The shared campaign authoring kit: daters and builders every campaign style uses.
import { describe, expect, it } from 'vitest'
import { act, dateMonth, datePages, lineBand, page, step, week, weekend, with_ } from '@questender/engine/content/authoring/index'
import type { Draft } from '@questender/engine/content/authoring/index'

const d = (title: string): Draft => page(title, 'inn', 'text', [])
const YEAR = { prefix: 'x', name: 'Test', year: 2022 }

describe('datePages', () => {
  it('dates drafts day by day, a Saturday page covering the weekend', () => {
    // 2022-01-06 is a Thursday.
    const pages = datePages('2022-01-06', [[1, [d('thu'), d('fri'), weekend(d('sat')), d('mon')]]], { ...YEAR, firstId: 5 })
    expect(pages.map((p) => [p.id, p.day, p.span])).toEqual([['x-5', 6, undefined], ['x-6', 7, undefined], ['x-7', 8, 2], ['x-8', 10, undefined]])
    expect(pages.every((p) => !('wk' in p))).toBe(true)
  })

  it('lets the last day stand alone', () => {
    const [p] = datePages('2022-12-31', [[12, [weekend(d('eve'))]]], { ...YEAR, lastDay: '2022-12-31' })
    expect(p.span).toBeUndefined()
  })

  it('throws when a draft misses its month or its weekend', () => {
    expect(() => datePages('2022-01-31', [[1, [d('a'), d('b')]]], YEAR)).toThrow(/not in month 1/)
    expect(() => datePages('2022-01-08', [[1, [d('a')]]], YEAR)).toThrow(/Saturdays/)
  })
})

describe('dateMonth', () => {
  it('gives one page per day, and an undated leap-day page', () => {
    const pages = dateMonth([d('1'), d('2'), d('leap')], { prefix: 'm', name: 'M', month: 2, days: 2, leapPage: true })
    expect(pages.map((p) => [p.id, p.month, p.day])).toEqual([['m-1', 2, 1], ['m-2', 2, 2], ['m-3', undefined, undefined]])
    expect(() => dateMonth([d('1')], { prefix: 'm', name: 'M', month: 2, days: 2 })).toThrow(/needs 2 pages/)
  })
})

describe('week-style builders', () => {
  it('stamps Monday to Friday and a two-day weekend page', () => {
    const spec = (id: string) => ({ id, title: id, scene: 'inn' as const, text: '', steps: [] })
    const pages = week('2024-01-01', ['a', 'b', 'c', 'd', 'e', 'f'].map(spec))
    expect(pages.map((p) => [p.day, p.span])).toEqual([[1, undefined], [2, undefined], [3, undefined], [4, undefined], [5, undefined], [6, 2]])
    expect(() => week('2024-01-01', [spec('a')])).toThrow(/needs 6 pages/)
  })

  it('leaves out empty keys', () => {
    expect(act('l', 'r')).toEqual({ label: 'l', result: 'r' })
    expect(Object.keys(step(undefined, act('l', 'r')))).toEqual(['options'])
    expect(lineBand(['t', { type: 'boon' }], { min: 3 })).toEqual({ min: 3, text: 't', effects: [{ type: 'boon' }] })
    expect(with_([{ id: 'a', price: 1 }], { id: 'b', price: 2 })).toHaveLength(2)
  })
})
