// @vitest-environment node
// Days in the campaign studio: a tab per month with each day under its
// weekday, and a page picture's framing (image.focus, pack format 5), which
// the game uses to crop it to the scene's 2:1 box.
import { describe, expect, it } from 'vitest'
import '@questender/engine/content/catalog'
import { KNOWN_IDS } from '@questender/engine/content'
import { PACK_FORMAT } from '@questender/engine/packFormat'
import { PackError, parsePack } from '@questender/engine/packSchema'
import { focusAt, framingAxes, monthTabs, nudge, visibleBox } from '../src/create/dayLayout'
import { datePages, datingOf, emptyPack, newDay, toSaved } from '../src/create/model'
import { focusPosition } from '../src/ui/imageUrl'

const TODAY = '2026-12-13'
const KEY = `img/${'a'.repeat(64)}.webp`

/** A draft of `n` days, one a day from the first Wednesday of 2027 (January 6). */
function draft(n: number, weekendPages = false) {
  let p = emptyPack('Framed', TODAY)
  const dating = { ...datingOf(p), startWeekday: 3, weekendPages }
  p = datePages(p, dating)
  while (p.pages.length < n) p = datePages({ ...p, pages: [...p.pages, newDay(p)] }, dating)
  return p
}

describe('month tabs', () => {
  it('groups days by the month they fall in, each tab starting under its weekday (Monday first)', () => {
    const p = draft(40)
    const tabs = monthTabs(p)
    expect(tabs.map((t) => [t.label, t.pages.length])).toEqual([
      ['January', 26],
      ['February', 14],
    ])
    expect(p.firstDate).toBe('2027-01-06')
    expect(tabs[0]!.lead).toBe(2) // Wednesday: after Monday and Tuesday
    expect(tabs[1]!.lead).toBe(0) // February 1, 2027 is a Monday
    expect(tabs[1]!.pages[0]).toBe(26)
  })

  it('counts a weekend page once', () => {
    const tabs = monthTabs(draft(10, true))
    expect(tabs[0]!.pages).toHaveLength(10)
  })
})

describe('framing a picture in the 2:1 scene', () => {
  it('knows which way a picture can move', () => {
    expect(framingAxes(3)).toEqual({ x: true, y: false })
    expect(framingAxes(4 / 3)).toEqual({ x: false, y: true })
    expect(framingAxes(2)).toEqual({ x: false, y: false })
  })

  it('works out the part the scene shows', () => {
    // A 4:1 panorama shows half its width; at focus x 0 the left half, at 100 the right.
    expect(visibleBox(4, { x: 0, y: 50 })).toEqual({ left: 0, top: 0, width: 0.5, height: 1 })
    expect(visibleBox(4, { x: 100, y: 50 })).toEqual({ left: 0.5, top: 0, width: 0.5, height: 1 })
    // A square shows the middle half of its height by default.
    expect(visibleBox(1)).toEqual({ left: 0, top: 0.25, width: 1, height: 0.5 })
  })

  it('centres the view on a clicked point, as far as the edges allow', () => {
    expect(focusAt(1, 0.5, 0.1)).toEqual({ x: 50, y: 0 }) // the top edge
    expect(focusAt(1, 0.5, 0.5)).toEqual({ x: 50, y: 50 })
    expect(focusAt(1, 0.5, 0.6)).toEqual({ x: 50, y: 70 })
    expect(focusAt(4, 0.9, 0.5, { x: 10, y: 20 })).toEqual({ x: 100, y: 20 }) // sideways only
  })

  it('nudges within 0-100, and positions the crop like CSS', () => {
    expect(nudge(undefined, -10, 0)).toEqual({ x: 40, y: 50 })
    expect(nudge({ x: 95, y: 3 }, 10, -10)).toEqual({ x: 100, y: 0 })
    expect(focusPosition(undefined)).toBe('50% 50%')
    expect(focusPosition({ x: 20, y: 80 })).toBe('20% 80%')
  })
})

describe('image.focus in a pack (format 5)', () => {
  const framed = (focus: unknown, packFormat = PACK_FORMAT) => {
    const p = draft(1)
    const saved = toSaved({ ...p, pages: [{ ...p.pages[0]!, image: { key: KEY, alt: 'A gate', focus } as never }] })
    return { ...saved, packFormat }
  }
  const problems = (data: unknown) => {
    try {
      parsePack(data, KNOWN_IDS)
      return []
    } catch (e) {
      return (e as PackError).problems
    }
  }

  it('is accepted on a page picture, and the studio saves it as format 5', () => {
    expect(PACK_FORMAT).toBe(5)
    expect(framed({ x: 30, y: 70 }).packFormat).toBe(5)
    expect(parsePack(framed({ x: 30, y: 70 }), KNOWN_IDS).pages[0]!.image!.focus).toEqual({ x: 30, y: 70 })
  })

  it('needs format 5, and stays within 0-100', () => {
    expect(problems(framed({ x: 30, y: 70 }, 4))).toContain('packFormat: picture framing (image.focus) needs packFormat 5')
    expect(problems(framed({ x: 101, y: 0 })).join()).toMatch(/focus\.x/)
    expect(problems(framed({ x: 1 })).join()).toMatch(/focus\.y/)
  })
})
