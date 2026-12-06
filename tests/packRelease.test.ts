// @vitest-environment node
// Released packs (issue #3, step 2): what the server sends for a run is the
// pages unlocked so far, and nothing about later pages besides their dates.
import { describe, expect, it } from 'vitest'
import { campaign } from '@questender/engine/campaign'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { KNOWN_IDS } from '@questender/engine/content'
import { isStub } from '@questender/engine/packChunks'
import { releasePack } from '@questender/engine/packRelease'
import { PackError, parseReleased } from '@questender/engine/packSchema'
import type { Campaign } from '@questender/engine/types'

const json = <T>(x: T): T => JSON.parse(JSON.stringify(x))

/** Ids of foes first fought after page `through`. */
function laterFoes(c: Campaign, through: number): string[] {
  const early = new Set(c.pages.slice(0, through + 1).flatMap((p) => [...(p.combat?.enemies ?? []), ...(p.dogfight?.craft ?? [])]))
  return [...new Set(c.pages.slice(through + 1).flatMap((p) => [...(p.combat?.enemies ?? []), ...(p.dogfight?.craft ?? [])]))].filter((id) => !early.has(id))
}

describe('releasePack', () => {
  for (const e of BUNDLED_CATALOG) {
    it(`${e.id}: every cut loads, with exactly the released pages and no later foes`, () => {
      const c = campaign(e.id)
      for (const through of [-1, 0, 6, Math.floor(c.pages.length / 2), c.pages.length - 1, c.pages.length + 5]) {
        const r = json(releasePack(c, through))
        const n = Math.max(0, Math.min(c.pages.length, through + 1))
        expect(r.released).toBe(n)
        expect(r.pages).toHaveLength(n)
        // Loads in the app: the schema passes and every id the released pages name is defined.
        const got = parseReleased(r, KNOWN_IDS, e.id)
        expect(got.pages).toHaveLength(c.pages.length)
        got.pages.forEach((p, i) => expect(isStub(p), `page ${i + 1}`).toBe(i >= n))
        expect(got.pages.slice(0, n)).toEqual(json(c.pages.slice(0, n)))
        // Nothing about a foe first met later: not its definition, not its name or text.
        const text = JSON.stringify(r)
        const own = [...(c.content?.enemies ?? []), ...(c.content?.craft ?? [])]
        for (const id of laterFoes(c, through)) {
          const def = own.find((d) => d.id === id)
          if (!def) continue // shared base foe
          expect(text, `${id} after page ${n}`).not.toContain(`"${def.id}"`)
          expect(text, `${def.name} after page ${n}`).not.toContain(def.text)
        }
      }
    })
  }

  it('keeps legacy marks back until a released page awards or checks them', () => {
    const c = campaign('verdant')
    expect(c.legacy?.length).toBeGreaterThan(0)
    expect(releasePack(c, 0).legacy).toEqual([])
    expect(releasePack(c, c.pages.length - 1).legacy).toEqual(c.legacy)
  })

  it('rejects a released pack whose pages disagree with its dates, or that sends more than it says', () => {
    const r = json(releasePack(campaign('thaw'), 3))
    expect(() => parseReleased({ ...r, released: 2 }, KNOWN_IDS, 'thaw')).toThrow(PackError)
    const moved = json(r)
    moved.pages[1]!.day = 27
    moved.pages[1]!.month = 2
    expect(() => parseReleased(moved, KNOWN_IDS, 'thaw')).toThrow(/different date/)
    expect(() => parseReleased(r, KNOWN_IDS, 'santa')).toThrow(/expected "santa"/)
  })
})
