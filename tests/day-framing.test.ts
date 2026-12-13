// @vitest-environment node
// Days in the campaign studio: a tab per month with each day under its
// weekday, and a page picture's framing (image.frame and image.focus, pack
// format 5), which the game uses to shape the scene box and crop the picture.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import '@questender/engine/content/catalog'
import { KNOWN_IDS } from '@questender/engine/content'
import { PACK_FORMAT } from '@questender/engine/packFormat'
import { PackError, parsePack } from '@questender/engine/packSchema'
import { bestFrame, focusAt, framingAxes, monthTabs, nudge, visibleBox } from '../src/create/dayLayout'
import { datePages, datingOf, emptyPack, newDay, toSaved } from '../src/create/model'
import { FRAME_RATIOS, focusPosition, frameRatio } from '../src/ui/imageUrl'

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

describe('frames: the scene box\'s shape for a picture', () => {
  it('picks the frame that cuts the least off', () => {
    expect(bestFrame(1299 / 696)).toBe('wide') // 1.87
    expect(bestFrame(2.5)).toBe('wide')
    expect(bestFrame(1236 / 600)).toBe('wide') // 2.06: a 2:1 picture still loses least as wide
    expect(bestFrame(1.2)).toBe('square')
    expect(bestFrame(1027 / 1028)).toBe('square')
    expect(bestFrame(0.85)).toBe('tall')
    expect(bestFrame(531 / 984)).toBe('tall') // 0.54
  })

  it('gives each frame its shape, and the classic 2:1 without one', () => {
    expect(FRAME_RATIOS).toEqual({ wide: 16 / 9, square: 1, tall: 3 / 4 })
    expect(frameRatio('tall')).toBe(0.75)
    expect(frameRatio(undefined)).toBe(2)
  })

  it('frames the crop in the chosen box', () => {
    // A 3:4 picture in a tall frame shows all of it; in a square one, the middle three quarters of its height.
    expect(framingAxes(0.75, frameRatio('tall'))).toEqual({ x: false, y: false })
    expect(framingAxes(0.75, frameRatio('square'))).toEqual({ x: false, y: true })
    expect(visibleBox(0.75, { x: 50, y: 0 }, 1)).toEqual({ left: 0, top: 0, width: 1, height: 0.75 })
    // A square picture in a tall frame moves sideways.
    expect(framingAxes(1, 0.75)).toEqual({ x: true, y: false })
    expect(focusAt(1, 1, 0.5, undefined, 0.75)).toEqual({ x: 100, y: 50 })
  })

  it('shapes the game\'s scene box for a framed picture; drawn art and unframed pictures stay 2:1', async () => {
    vi.stubEnv('VITE_ASSETS_URL', 'https://assets.example')
    vi.resetModules()
    try {
      const { Scene } = await import('../src/ui/Scene')
      const render = (image?: object) => renderToStaticMarkup(createElement(Scene, { scene: 'harbor', image: image as never, icons: [], found: [], disabled: true, onFind: () => {} }))
      const tall = render({ key: KEY, alt: 'A gate', frame: 'tall', focus: { x: 50, y: 20 } })
      expect(tall).toContain('class="scene scene-framed"')
      expect(tall).toContain('--frame:0.75')
      expect(tall).toContain('object-position:50% 20%')
      expect(tall).toContain('xMidYMax meet') // the actors stand whole along the bottom
      expect(render({ key: KEY, alt: 'A gate' })).toContain('class="scene"')
      expect(render()).not.toContain('scene-framed')
    } finally {
      vi.unstubAllEnvs()
      vi.resetModules()
    }
  })
})

describe('image.focus and image.frame in a pack (format 5)', () => {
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
    expect(problems(framed({ x: 30, y: 70 }, 4))).toContain('packFormat: picture framing (image.frame, image.focus) needs packFormat 5')
    expect(problems(framed({ x: 101, y: 0 })).join()).toMatch(/focus\.x/)
    expect(problems(framed({ x: 1 })).join()).toMatch(/focus\.y/)
  })

  it('takes a frame only from the three shapes, and only in format 5', () => {
    const shaped = (frame: unknown, packFormat = PACK_FORMAT) => {
      const p = draft(1)
      const saved = toSaved({ ...p, pages: [{ ...p.pages[0]!, image: { key: KEY, alt: 'A gate', frame } as never }] })
      return { ...saved, packFormat }
    }
    expect(parsePack(shaped('tall'), KNOWN_IDS).pages[0]!.image!.frame).toBe('tall')
    expect(problems(shaped('tall', 4))).toContain('packFormat: picture framing (image.frame, image.focus) needs packFormat 5')
    expect(problems(shaped('round')).join()).toMatch(/frame/)
  })
})
