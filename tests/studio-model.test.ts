// @vitest-environment node
// The campaign studio's draft model (src/create/model.ts): what it builds must
// be a pack the game loads, dated on the weekday the creator picked.
import { PACK_FORMAT } from '@questender/engine/packFormat'
import { describe, expect, it } from 'vitest'
import '@questender/engine/content/catalog'
import { weekday } from '@questender/engine/calendar'
import { KNOWN_IDS } from '@questender/engine/content'
import { parsePack } from '@questender/engine/packSchema'
import { friendly } from '../src/create/words'
import { fitWithin, sha256Hex, toBase64 } from '../src/create/images'
import {
  actionOf,
  asDraftPack,
  datePages,
  datingOf,
  describeUnlock,
  emptyPack,
  firstWeekdayOf,
  newDay,
  pageDates,
  setAction,
  slug,
  toSaved,
  uniqueId,
  unlockChoices,
} from '../src/create/model'

const TODAY = '2026-12-12'

describe('studio drafts', () => {
  it('start as a pack the game loads, in the newest pack format', () => {
    const p = emptyPack('The Lantern Road!', TODAY)
    expect(p.id).toBe('the-lantern-road')
    expect(p.packFormat).toBe(PACK_FORMAT)
    expect(() => parsePack(toSaved(p), KNOWN_IDS)).not.toThrow()
  })

  it('save in the newest pack format, so an older draft can use map choices', () => {
    const p = { ...emptyPack('Old draft', TODAY), packFormat: 3 }
    p.pages[0] = { ...p.pages[0]!, steps: [{ options: [{ label: 'North', result: 'Cold.', at: { x: 20, y: 30 } }, { label: 'South', result: 'Warm.', at: { x: 70, y: 80 } }] }] }
    const saved = toSaved(p)
    expect(saved.packFormat).toBe(PACK_FORMAT)
    expect(() => parsePack(saved, KNOWN_IDS)).not.toThrow()
  })

  it('date every page from the first chosen weekday of the year', () => {
    expect(firstWeekdayOf(2027, 3)).toBe('2027-01-06') // the first Wednesday of 2027
    let p = emptyPack('Week', TODAY)
    for (let i = 0; i < 6; i++) p = { ...p, pages: [...p.pages, newDay(p)] }
    p = datePages(p, { year: 2027, startWeekday: 3, weekendPages: false })
    expect(p.firstDate).toBe('2027-01-06')
    expect(p.pageCount).toBe(7)
    expect(p.pages.map((d) => weekday(pageDates(p, d)[0]!))).toEqual([3, 4, 5, 6, 0, 1, 2])
    expect(datingOf(p)).toEqual({ year: 2027, startWeekday: 3, weekendPages: false })
    expect(() => parsePack(toSaved(p), KNOWN_IDS)).not.toThrow()
  })

  it('start a seasonal campaign on the 1st of its month every year, one page a day, and switch back', () => {
    let p = emptyPack('Fools', TODAY)
    for (let i = 0; i < 29; i++) p = { ...p, pages: [...p.pages, newDay(p)] }
    p = datePages(p, { year: 2027, startWeekday: 1, weekendPages: true, season: { month: 4, label: 'April event' } })
    expect(p.firstDate).toBe('2027-04-01')
    expect(p.season).toEqual({ month: 4, label: 'April event' })
    expect(p.weekendPages).toBe(false)
    expect(p.pages.map((d) => `${d.month}-${d.day}`)).toEqual(Array.from({ length: 30 }, (_, i) => `4-${i + 1}`))
    expect(p.pages.some((d) => d.span)).toBe(false)
    expect(datingOf(p).season).toEqual({ month: 4, label: 'April event' })
    expect(() => parsePack(toSaved(p), KNOWN_IDS)).not.toThrow()
    // Days added later stay in the season; a blank name falls back to the month's.
    p = datePages({ ...p, pages: p.pages.slice(0, 3) }, { ...datingOf(p), season: { month: 4, label: ' ' } })
    expect(p.season!.label).toBe('April event')
    // Back to a weekday start: no season left.
    p = datePages(p, { ...datingOf(p), season: undefined, startWeekday: 3 })
    expect(p.season).toBeUndefined()
    expect(weekday(p.firstDate)).toBe(3)
  })

  it('give Saturday and Sunday one page when asked', () => {
    let p = emptyPack('Weekends', TODAY)
    for (let i = 0; i < 6; i++) p = { ...p, pages: [...p.pages, newDay(p)] }
    p = datePages(p, { year: 2027, startWeekday: 4, weekendPages: true })
    const days = p.pages.map((d) => pageDates(p, d).map((x) => weekday(x)))
    expect(days.slice(0, 4)).toEqual([[4], [5], [6, 0], [1]])
    expect(datingOf(p).weekendPages).toBe(true)
    expect(() => parsePack(toSaved(p), KNOWN_IDS)).not.toThrow()
  })

  it('keep the weekend choice before any page reaches a Saturday, and use it for days added later', () => {
    let p = emptyPack('Short', TODAY)
    p = datePages(p, { year: 2027, startWeekday: 1, weekendPages: true })
    expect(p.pages.some((d) => d.span)).toBe(false)
    expect(datingOf(p).weekendPages).toBe(true)
    expect(() => parsePack(toSaved(p), KNOWN_IDS)).not.toThrow()
    for (let i = 0; i < 6; i++) p = datePages({ ...p, pages: [...p.pages, newDay(p)] }, datingOf(p))
    expect(p.pages[5]!.span).toBe(2) // the sixth page, from a Monday start, is Saturday and Sunday
    p = datePages(p, { ...datingOf(p), weekendPages: false })
    expect(datingOf(p).weekendPages).toBe(false)
    expect(p.pages.some((d) => d.span)).toBe(false)
  })

  it('read an older draft without the setting from its pages', () => {
    let p = emptyPack('Old', TODAY)
    for (let i = 0; i < 6; i++) p = { ...p, pages: [...p.pages, newDay(p)] }
    const { weekendPages: _w, ...old } = datePages(p, { year: 2027, startWeekday: 1, weekendPages: true })
    expect(datingOf(old).weekendPages).toBe(true)
  })

  it('switch a page between actions, keeping its text and steps', () => {
    const d = { ...newDay(emptyPack('A', TODAY)), text: 'Hello' }
    for (const kind of ['combat', 'dogfight', 'shop', 'rest', 'explore', 'story'] as const) {
      const next = setAction(d, kind, 'thug', 'raider')
      expect(actionOf(next), kind).toBe(kind)
      expect(next.text).toBe('Hello')
      expect(next.steps).toEqual(d.steps)
    }
    expect(setAction(setAction(d, 'combat', 'thug'), 'shop').combat).toBeUndefined()
  })

  it('make unique ids and slugs', () => {
    expect(slug('  Ça va, Monde!  ')).toBe('ca-va-monde')
    expect(slug('!!!')).toBe('campaign')
    expect(uniqueId('x', 'Hero', ['x-hero', 'x-hero-2'])).toBe('x-hero-3')
  })

  it('save without empty lists, and read back whatever the server had', () => {
    const p = emptyPack('Saved', TODAY)
    const saved = toSaved(p)
    expect(saved.content).toBeUndefined()
    expect(saved.achievements).toBeUndefined()
    expect(asDraftPack(saved, TODAY).content.heroes).toEqual([])
    expect(asDraftPack({ title: 'Only a title' }, TODAY).title).toBe('Only a title')
  })
})

describe('achievement unlock choices', () => {
  it('list the flags, marks and fight wins the pages can give', () => {
    const p = emptyPack('Flags', TODAY)
    const fight = setAction({ ...newDay(p), id: 'f1', title: 'The bridge' }, 'combat', 'thug')
    p.pages[0]!.steps[0]!.options[0]!.effects = [{ type: 'flag', id: 'met_owl' }, { type: 'legacy', id: 'oath' }]
    p.pages.push(fight)
    const c = unlockChoices(p)
    expect(c.flags).toEqual(['met_owl', 'won:f1'])
    expect(c.marks).toEqual(['oath'])
    expect(describeUnlock({ kind: 'flag', id: 'won:f1' }, c.pages)).toBe('Win the fight on "The bridge"')
    expect(describeUnlock({ kind: 'daysPlayed', n: 3 }, c.pages)).toBe('Play 3 days')
  })
})

describe('studio helpers', () => {
  it('shrink pictures to 1600 px on the long side, never enlarging', () => {
    expect(fitWithin(4000, 2000)).toEqual({ w: 1600, h: 800 })
    expect(fitWithin(800, 600)).toEqual({ w: 800, h: 600 })
  })

  it('hash and encode bytes', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    expect(await sha256Hex(bytes)).toBe('039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81')
    expect(toBase64(bytes)).toBe('AQID')
  })

  it('word schema problems for creators', () => {
    expect(friendly('pages.2.steps.0.options.1.label: Invalid input')).toBe('Day 3, step 1 option 2.label: Invalid input')
    expect(friendly('page 4 (x-4): unknown enemy "bob"')).toBe('Day 4: unknown enemy "bob"')
  })
})
