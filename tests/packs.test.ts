// @vitest-environment node
// Campaign packs as data (issue #90): every bundled campaign must survive
// TS → JSON → schema with no losses, play exactly the same from JSON, and keep
// the content-version stamp saves were written against.
import { describe, expect, it, vi } from 'vitest'
import { campaign, contentVersion, listCampaigns } from '@questender/engine/campaign'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { ALL_PACKS } from '@questender/engine/content/allPacks'
import { BUNDLED_PACKS } from '@questender/engine/content/packs'
import { KNOWN_IDS } from '@questender/engine/content'
import { inWorldDate } from '@questender/engine/inWorldDate'
import { packVersion } from '@questender/engine/packVersion'
import { PackError, parsePack } from '@questender/engine/packSchema'
import type { Campaign } from '@questender/engine/types'
import { playYear } from './helpers/playYear'

const asJson = (c: Campaign): unknown => JSON.parse(JSON.stringify(c))

describe('bundled packs as data', () => {
  it('lists every catalog entry once, in catalog order, in packs.ts and allPacks.ts', () => {
    expect(Object.keys(BUNDLED_PACKS)).toEqual(BUNDLED_CATALOG.map((e) => e.id))
    expect(ALL_PACKS.map((c) => c.id)).toEqual(BUNDLED_CATALOG.map((e) => e.id))
  })

  for (const e of BUNDLED_CATALOG) {
    it(`${e.id}: round-trips through JSON and the schema with no losses`, () => {
      const c = campaign(e.id)
      const json = asJson(c)
      // Nothing is dropped by JSON (no functions, undefined-only keys aside).
      expect(json).toEqual(c)
      const parsed = parsePack(json, KNOWN_IDS, e.id)
      expect(parsed).toEqual(c)
      // Same pages → same content-version stamp, so saves keep resolving.
      expect(packVersion(parsed)).toBe(contentVersion(e.id))
      // In-world dates are data now and render the same from JSON.
      for (const i of [0, 1, Math.floor(c.pages.length / 2), c.pages.length - 1]) expect(inWorldDate(parsed, i)).toBe(inWorldDate(c, i))
    })
  }

  it('plays exactly the same from the JSON packs (same journal and final state)', async () => {
    const fromTs = new Map(listCampaigns().map((c) => [c.id, playYear(c.id, 7)]))
    // A fresh engine whose loaders hand back plain JSON, as the web build does.
    vi.resetModules()
    const engine = await import('@questender/engine/campaign')
    await import('@questender/engine/content/catalog')
    for (const c of ALL_PACKS) engine.registerCampaignLoader(c.id, async () => asJson(c))
    await engine.loadCampaigns(ALL_PACKS.map((c) => c.id))
    const fresh = await import('./helpers/playYear')
    for (const [id, ts] of fromTs) {
      const js = fresh.playYear(id, 7)
      expect(js.finished || js.dayIndex > 0, id).toBe(true)
      expect(js.journal, id).toEqual(ts.journal)
      expect(js, id).toEqual(ts)
      expect(engine.contentVersion(id), id).toBe(contentVersion(id))
    }
  }, 60_000)
})

describe('in-world calendars', () => {
  it('render each kind of calendar', () => {
    expect(inWorldDate(campaign('halcyon'), 0)).toBe('Ring-cycle 412')
    expect(inWorldDate(campaign('brightwatch'), 0)).toMatch(/^Firstfrost \d/)
    const pages = [{ id: 'a', month: 2, day: 3, span: 2 }, { id: 'b' }] as Campaign['pages']
    expect(inWorldDate({ pages, calendar: { kind: 'months', months: 'ABCDEFGHIJKL'.split('') } }, 0)).toBe('B 3–4')
    expect(inWorldDate({ pages, calendar: { kind: 'months', months: 'ABCDEFGHIJKL'.split('') } }, 1)).toBe('A 2')
    expect(inWorldDate({ pages, calendar: { kind: 'doors' } }, 1)).toBe('The 2nd door')
    expect(inWorldDate({ pages, calendar: { kind: 'doors', last: 'The end' } }, 1)).toBe('The end')
    expect(inWorldDate({ pages, calendar: { kind: 'doors' } }, 110)).toBe('The 111th door')
    expect(inWorldDate({ pages }, 4)).toBe('Firstfrost 5')
  })
})

describe('pack validation', () => {
  const base = () => asJson(campaign('santa')) as Record<string, unknown> & { pages: Record<string, unknown>[] }
  const problems = (data: unknown) => {
    try {
      parsePack(data, KNOWN_IDS, 'santa')
      return []
    } catch (e) {
      expect(e).toBeInstanceOf(PackError)
      return (e as PackError).problems
    }
  }

  it('accepts a good pack', () => expect(problems(base())).toEqual([]))

  it('names the path of a wrong type, a misspelt key and an unknown effect', () => {
    const p = base()
    p.pages[0]!.title = 7
    p.pages[1]!.combt = {}
    ;(p.pages[2]!.steps as { options: { effects?: unknown[] }[] }[]).push({ options: [{ label: 'Go', effects: [{ type: 'teleport' }] }] })
    const out = problems(p).join('\n')
    expect(out).toMatch(/pages\.0\.title: .*expected string/)
    expect(out).toMatch(/pages\.1: Unrecognized key: "combt"/)
    expect(out).toMatch(/pages\.2\.steps\.\d+\.options\.0\.effects\.0\.type/)
  })

  it('catches references to content no pack defines, and a wrong page count', () => {
    const p = base()
    const fight = p.pages.find((x) => x.combat) as { combat: { enemies: string[] } }
    fight.combat.enemies = ['nobody']
    p.heroIds = ['ghost']
    p.pageCount = 3
    const out = problems(p).join('\n')
    expect(out).toMatch(/unknown enemy "nobody"/)
    expect(out).toMatch(/heroIds: unknown hero "ghost"/)
    expect(out).toMatch(/pageCount is 3 but the pack has 25 pages/)
  })

  it('rejects a function where data belongs', () => {
    expect(problems({ ...base(), calendar: () => 'x' }).join()).toMatch(/calendar/)
  })
})
