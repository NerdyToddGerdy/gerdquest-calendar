// @vitest-environment node
// Monthly pack files (issue #95): a built campaign is a manifest plus one file
// per authored month, and the app loads only the months its runs have reached.
// These tests load the real built files into a fresh engine (as the web build
// does) and check that nothing changes for play or saves, and that a page whose
// month hasn't arrived can't be shown or played.
import { describe, expect, it, vi } from 'vitest'
import { contentById } from './helpers/contentById'
import { campaign, contentVersion, listCampaigns } from '@questender/engine/campaign'
import { isBossPage } from '@questender/engine/feats'
import { monthlyPackFiles, type PackFile } from '@questender/engine/content/monthlyPacks'
import { fromManifest, splitPack, withMonth, type MonthChunk, type PackManifest } from '@questender/engine/packChunks'
import { fnv1a, packVersion } from '@questender/engine/packVersion'
import { toStored } from '@questender/engine/saveFormat'
import { playYear } from './helpers/playYear'

const built = monthlyPackFiles(fnv1a)
const fileAt = (id: string, file: string): PackFile => built.files.find((f) => f.path === `packs/${id}/${file}`)!

/** A fresh engine whose loaders serve the built monthly files, logging what was fetched. */
async function monthlyEngine() {
  vi.resetModules()
  const engine = await import('@questender/engine/campaign')
  await import('@questender/engine/content/catalog')
  const fetched: string[] = []
  const serve = (id: string, file: string) => {
    fetched.push(`${id}/${file}`)
    return Promise.resolve(JSON.parse(fileAt(id, file).json) as unknown)
  }
  for (const c of listCampaigns()) engine.registerCampaignLoader(c.id, () => serve(c.id, built.manifests[c.id]!), (file) => serve(c.id, file))
  const saves = await import('@questender/engine/saveFormat')
  const helper = await import('./helpers/playYear')
  const chunks = await import('@questender/engine/packChunks')
  return { engine, saves, helper, chunks, fetched }
}

const manifestOf = (id: string) => JSON.parse(fileAt(id, built.manifests[id]!).json) as PackManifest

describe('splitting a pack into months', () => {
  for (const c of listCampaigns()) {
    it(`${c.id}: the manifest and months assemble into the pack exactly, with the same version stamp`, () => {
      const m = manifestOf(c.id)
      expect(m.stamp).toBe(packVersion(c))
      expect(m.stamp).toBe(contentVersion(c.id))
      let a = fromManifest(m)
      for (const ref of m.months) a = withMonth(a, ref, JSON.parse(fileAt(c.id, ref.file).json) as MonthChunk)
      const { lastFight, ...rest } = a
      expect(contentById(rest)).toEqual(contentById(JSON.parse(JSON.stringify(c))))
      // The boss check gives the same answer from the manifest's lastFight as from the full pages.
      c.pages.forEach((_, i) => expect(isBossPage({ pages: c.pages, lastFight }, i), `page ${i}`).toBe(isBossPage(c, i)))
    })
  }

  it('makes one file per authored month, in order, covering every page once', () => {
    for (const c of listCampaigns()) {
      const m = manifestOf(c.id)
      expect(m.months.map((r) => r.month)).toEqual([...new Set(m.dates.map((d) => d[0]))])
      expect(m.months.reduce((n, r) => n + r.count, 0)).toBe(c.pages.length)
    }
    expect(manifestOf('santa').months.map((r) => r.month)).toEqual([12])
    expect(manifestOf('verdant').months.map((r) => r.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('refuses a pack whose pages go back a month', () => {
    const c = campaign('emberroad')
    const pages = [c.pages[40]!, c.pages[0]!]
    expect(() => splitPack({ ...c, pages }, () => 'x.json')).toThrow(/goes back to month 1/)
  })
})

describe('loading month by month', () => {
  it('opening a campaign fetches its manifest and first month only; later pages are locked stubs', async () => {
    const { engine, fetched } = await monthlyEngine()
    const c = await engine.loadCampaign('verdant')
    const m = manifestOf('verdant')
    expect(fetched).toEqual([`verdant/${built.manifests.verdant}`, `verdant/${m.months[0]!.file}`])
    expect(engine.contentVersion('verdant')).toBe(contentVersion('verdant'))
    expect(c.pages).toHaveLength(campaign('verdant').pages.length)
    const firstFeb = m.months[1]!.first
    expect(engine.isPageLoaded(c, firstFeb - 1)).toBe(true)
    expect(engine.isPageLoaded(c, firstFeb)).toBe(false)
    expect(c.pages[firstFeb]).toMatchObject({ title: '', text: '', steps: [] })
    expect(c.pages[firstFeb]!.id).toBe(`#${firstFeb}`)
    // Dates still work for every page, from the stubs.
    expect(engine.pageDate(c, c.pages.length - 1, '2026-01-03')).toBe(engine.pageDate(campaign('verdant'), c.pages.length - 1, '2026-01-03'))
    // Even with its date long past, a stub stays locked (play stopping there: see below).
    expect(engine.isPageUnlocked(c, firstFeb, '2026-01-03', '2030-01-01')).toBe(false)
    expect(engine.isPageUnlocked(c, firstFeb - 1, '2026-01-03', '2030-01-01')).toBe(true)
  })

  it('loadForRuns fetches the months the furthest-ahead run reaches by today, and no more', async () => {
    const { engine, fetched } = await monthlyEngine()
    const m = manifestOf('emberroad')
    const start = '2026-01-03'
    // Run A is 10 pages in; run B started earlier and today unlocks into its third month.
    const today = engine.pageDate(campaign('emberroad'), m.months[2]!.first + 3, '2025-12-27')
    const runs = [
      { campaignId: 'emberroad', startDate: start, dayIndex: 10 },
      { campaignId: 'emberroad', startDate: '2025-12-27', dayIndex: 5 },
    ]
    expect(engine.runsCovered(runs, today)).toBe(false)
    await engine.loadForRuns(runs, today)
    expect(engine.runsCovered(runs, today)).toBe(true)
    expect(fetched.filter((f) => f.includes('/m'))).toEqual(m.months.slice(0, 3).map((r) => `emberroad/${r.file}`))
    const c = engine.campaign('emberroad')
    expect(engine.isPageLoaded(c, m.months[2]!.first + 3)).toBe(true)
    expect(engine.isPageLoaded(c, m.months[3]!.first)).toBe(false)
    // A run's own position counts even if the clock went backwards.
    await engine.loadForRuns([{ campaignId: 'emberroad', dayIndex: m.months[4]!.first }], '2000-01-01')
    expect(engine.isPageLoaded(engine.campaign('emberroad'), m.months[4]!.first)).toBe(true)
    // Loading again fetches nothing new.
    const n = fetched.length
    await engine.loadForRuns(runs, today)
    expect(fetched).toHaveLength(n)
  })

  it('months loading at the same time all land', async () => {
    const { engine } = await monthlyEngine()
    await engine.loadCampaign('starwake')
    const m = manifestOf('starwake')
    await Promise.all(m.months.map((r) => engine.loadPagesThrough('starwake', r.first)))
    const c = engine.campaign('starwake')
    expect(c.pages.every((_, i) => engine.isPageLoaded(c, i))).toBe(true)
    expect(c.pages).toEqual(campaign('starwake').pages)
  })

  it('plays every campaign exactly the same from monthly files (same journal and final state)', async () => {
    const fromTs = new Map(listCampaigns().map((c) => [c.id, playYear(c.id, 11)]))
    const { engine, helper } = await monthlyEngine()
    await engine.loadForRuns(listCampaigns().map((c) => ({ campaignId: c.id, startDate: '2026-01-03' })), '2030-01-01')
    for (const [id, ts] of fromTs) {
      const js = helper.playYear(id, 11)
      expect(js.journal, id).toEqual(ts.journal)
      expect(js, id).toEqual(ts)
    }
  }, 60_000)

  it('a playthrough with only the first month loaded stops at the end of that month', async () => {
    const { engine, helper } = await monthlyEngine()
    await engine.loadCampaign('emberroad')
    const s = helper.playYear('emberroad', 3)
    expect(s.dayIndex).toBe(manifestOf('emberroad').months[1]!.first - 1)
    expect(s.finished).toBeFalsy()
  }, 60_000)
})

describe('saves with monthly packs', () => {
  it('a save made from the whole pack reads back identically once its months are loaded', async () => {
    const run = playYear('verdant', 5, 70)
    const stored = JSON.parse(JSON.stringify(toStored(run)))
    const { engine, saves } = await monthlyEngine()
    await engine.loadForRuns([{ campaignId: 'verdant', startDate: run.startDate, dayIndex: run.dayIndex }], run.startDate)
    expect(engine.contentVersion('verdant')).toBe(stored.jrnl.v)
    expect(saves.journalDrifted(stored)).toBe(false)
    expect(saves.fromStored(stored).journal).toEqual(run.journal)
    // And re-saving it gives the same stored form.
    expect(JSON.parse(JSON.stringify(saves.toStored(saves.fromStored(stored))))).toEqual(stored)
  })

  it('reading a save before its months load fails loudly instead of losing journal lines', async () => {
    const run = playYear('verdant', 5, 70)
    const stored = JSON.parse(JSON.stringify(toStored(run)))
    const { engine, saves } = await monthlyEngine()
    await engine.loadCampaign('verdant')
    expect(() => saves.fromStored(stored)).toThrow(/isn't loaded yet/)
  })
})

describe('monthly file validation', () => {
  it('rejects a month file that does not match its manifest, and leaves the campaign as it was', async () => {
    const { engine, chunks } = await monthlyEngine()
    const m = manifestOf('emberroad')
    const feb = JSON.parse(fileAt('emberroad', m.months[1]!.file).json) as MonthChunk
    engine.registerCampaignLoader(
      'emberroad',
      () => Promise.resolve(JSON.parse(fileAt('emberroad', built.manifests.emberroad!).json)),
      (file) => {
        if (file !== m.months[1]!.file) return Promise.resolve(JSON.parse(fileAt('emberroad', file).json))
        return Promise.resolve({ ...feb, pages: [{ ...feb.pages[0], day: 31 }, ...feb.pages.slice(1)] })
      },
    )
    await engine.loadCampaign('emberroad')
    await expect(engine.loadPagesThrough('emberroad', m.months[1]!.first)).rejects.toThrow(/different date than its manifest/)
    expect(chunks.isStub(engine.campaign('emberroad').pages[m.months[1]!.first])).toBe(true)
  })

  it('rejects a manifest whose months leave a gap, or a misspelt field', async () => {
    const { engine } = await monthlyEngine()
    const m = manifestOf('santa')
    engine.registerCampaignLoader('santa', () => Promise.resolve({ ...m, months: [{ ...m.months[0]!, count: 24 }] }), () => Promise.resolve(null))
    await expect(engine.loadCampaign('santa')).rejects.toThrow(/months cover 24 pages but the pack has 25/)
    engine.registerCampaignLoader('santa', () => Promise.resolve({ ...m, stmap: 'x' }), () => Promise.resolve(null))
    await expect(engine.loadCampaign('santa')).rejects.toThrow(/Unrecognized key: "stmap"/)
  })
})

describe('late foes travel with their month', () => {
  for (const c of listCampaigns()) {
    it(`${c.id}: each enemy and craft is defined in the file of the month it is first fought in`, () => {
      const m = manifestOf(c.id)
      const chunks = m.months.map((ref) => JSON.parse(fileAt(c.id, ref.file).json) as MonthChunk)
      const firstIn = new Map<string, number>()
      chunks.forEach((ch, k) => {
        for (const p of ch.pages) for (const r of [...(p.combat?.enemies ?? []), ...(p.dogfight?.craft ?? [])]) if (!firstIn.has(r)) firstIn.set(r, k)
      })
      const manifestJson = fileAt(c.id, built.manifests[c.id]!).json
      for (const kind of ['enemies', 'craft'] as const) {
        for (const d of c.content?.[kind] ?? []) {
          const k = firstIn.get(d.id) ?? 0
          const inManifest = (m.content?.[kind] ?? []).some((x) => x.id === d.id)
          const holders = chunks.map((ch, i) => ((ch.content?.[kind] ?? []) as { id: string }[]).some((x) => x.id === d.id) ? i : -1).filter((i) => i >= 0)
          if (k === 0) {
            expect(inManifest, `${d.id} (first month) stays in the manifest`).toBe(true)
            expect(holders).toEqual([])
          } else {
            expect(inManifest, `${d.id} is left out of the manifest`).toBe(false)
            expect(holders, `${d.id} is in month file ${k} only`).toEqual([k])
            // Its text, and its name unless something earlier uses it too, isn't in the manifest.
            expect(manifestJson.includes(JSON.stringify(d.text)), `${d.id} text leaked`).toBe(false)
          }
        }
      }
    })
  }

  it('months arriving out of order still apply in order, so a month can use craft an earlier month brought', async () => {
    // Halcyon's Navy Frigate is defined in the month it's first flown against, and fought again in a later month.
    // Serve later months faster than earlier ones: the later month must wait for the earlier one.
    vi.resetModules()
    const engine = await import('@questender/engine/campaign')
    await import('@questender/engine/content/catalog')
    const m = manifestOf('halcyon')
    const order = new Map(m.months.map((r, i) => [r.file, i]))
    const serve = (file: string) =>
      new Promise<unknown>((done) => setTimeout(() => done(JSON.parse(fileAt('halcyon', file).json)), (m.months.length - (order.get(file) ?? 0)) * 3))
    for (const c of listCampaigns()) engine.registerCampaignLoader(c.id, () => Promise.resolve(JSON.parse(fileAt(c.id, built.manifests[c.id]!).json)), (file) => (c.id === 'halcyon' ? serve(file) : Promise.resolve(JSON.parse(fileAt(c.id, file).json))))
    const chunks = m.months.map((ref) => JSON.parse(fileAt('halcyon', ref.file).json) as MonthChunk)
    const brings = chunks.findIndex((ch) => ch.content?.craft?.some((d) => d.id === 'hd_frigate'))
    const usesLater = chunks.findIndex((ch, k) => k > brings && ch.pages.some((p) => p.dogfight?.craft.includes('hd_frigate')))
    expect(brings).toBeGreaterThan(0)
    expect(usesLater).toBeGreaterThan(brings)
    await engine.loadCampaign('halcyon')
    const last = m.months[m.months.length - 1]!
    await expect(engine.loadPagesThrough('halcyon', last.first + last.count - 1)).resolves.toBeTruthy()
    const c = engine.campaign('halcyon')
    expect(c.pages.every((_, i) => engine.isPageLoaded(c, i))).toBe(true)
  })

  it('a later month registers its foes when it arrives, so its fights work', async () => {
    const { engine } = await monthlyEngine()
    const content = await import('@questender/engine/content')
    const m = manifestOf('verdant')
    const lastRef = m.months[m.months.length - 1]!
    const late = (JSON.parse(fileAt('verdant', lastRef.file).json) as MonthChunk).content?.enemies ?? []
    expect(late.length).toBeGreaterThan(0)
    await engine.loadCampaign('verdant')
    expect(() => content.enemy(late[0]!.id)).toThrow(/Unknown enemy/)
    await engine.loadPagesThrough('verdant', lastRef.first)
    expect(content.enemy(late[0]!.id).name).toBe(late[0]!.name)
  })
})
