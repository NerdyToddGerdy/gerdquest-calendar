import { describe, expect, it } from 'vitest'
import { RANK_CONFIG } from '@questender/engine/rankConfig'
import { addSticker, canAddSticker, clampCaption, monthGrid, reorder, rotateBy, scaleBy, snapRotation, suggestCaptions, updateSticker, wrapText, moveBy } from '../src/ui/rank/share/cardModel'

describe('share card model', () => {
  it('snaps rotation to 15 degree steps within -180..180', () => {
    expect(snapRotation(7)).toBe(0)
    expect(snapRotation(8)).toBe(15)
    expect(snapRotation(-100)).toBe(-105)
    expect(snapRotation(190)).toBe(-165)
    expect(snapRotation(180)).toBe(180)
    expect(snapRotation(-180)).toBe(180)
  })

  it('adds stickers with a slight tilt, never past the cap or twice', () => {
    let list = addSticker([], 'a', () => 1)
    expect(list[0]!.rotation).toBe(8)
    expect(addSticker([], 'a', () => 0)[0]!.rotation).toBe(-8)
    expect(addSticker(list, 'a')).toBe(list)
    for (let i = 0; i < 20; i++) list = addSticker(list, `s${i}`)
    expect(list).toHaveLength(RANK_CONFIG.stickerCap)
    expect(canAddSticker(list, 'new')).toBe(false)
    expect(list.every((s) => s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 1)).toBe(true)
  })

  it('moves, rotates and scales within limits', () => {
    const [s] = addSticker([], 'a', () => 0.5)
    const [m] = updateSticker([s!], 'a', (x) => moveBy(x, 2, -2))
    expect(m!.x).toBe(1)
    expect(m!.y).toBe(0)
    expect(rotateBy({ ...s!, rotation: 0 }, 15).rotation).toBe(15)
    expect(updateSticker([s!], 'a', (x) => scaleBy(x, 100))[0]!.scale).toBe(2.5)
    expect(updateSticker([s!], 'a', (x) => scaleBy(x, 0.001))[0]!.scale).toBe(0.4)
  })

  it('reorders layers', () => {
    let l = addSticker(addSticker(addSticker([], 'a'), 'b'), 'c')
    l = reorder(l, 'a', 'forward')
    expect(l.map((s) => s.id)).toEqual(['b', 'a', 'c'])
    expect(reorder(l, 'b', 'back')).toBe(l)
    expect(reorder(l, 'c', 'forward')).toBe(l)
  })

  it('keeps captions short and suggests spoiler-free ones', () => {
    expect(clampCaption('x'.repeat(200))).toHaveLength(80)
    expect(clampCaption('a   b\n c')).toBe('a b c')
    expect(suggestCaptions([{ title: 'Brightwatch', pages: 18 }, { title: 'Empty', pages: 0 }], 5, 'Lamplighter')).toEqual(['Day 18 of Brightwatch', 'Rank 5, Lamplighter'])
    expect(wrapText('one two three four', 9)).toEqual(['one two', 'three', 'four'])
  })

  it('builds a Monday-first month grid', () => {
    const g = monthGrid('2026-12-17')
    expect(g.label).toBe('December 2026')
    expect(g.weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(g.weeks.flat().filter(Boolean)).toHaveLength(31)
    expect(g.weeks.every((w) => w.length === 7)).toBe(true)
    expect(monthGrid('2027-02-10').weeks).toHaveLength(4)
  })
})
