// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { contentById } from './helpers/contentById'
import { build, type Rollup } from 'vite'
import { authoredDate, listCampaigns } from '@questender/engine/campaign'
import { fromManifest, withMonth, type MonthChunk, type PackManifest } from '@questender/engine/packChunks'
import { packVersion } from '@questender/engine/packVersion'

// Campaign pages ship as data, not code (issues #90, #95): each campaign is a
// manifest at packs/<id>/<hash>.json plus a file per month, fetched as its
// runs reach it. No JS chunk may contain pages: that keeps the first load
// small and stops anyone reading future pages out of the scripts.
describe('built bundle', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'gerdquest-bundle-'))
  let chunks: Rollup.OutputChunk[] = []
  let assets: Rollup.OutputAsset[] = []

  beforeAll(async () => {
    const result = (await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true, write: false } })) as Rollup.RollupOutput
    chunks = result.output.filter((o): o is Rollup.OutputChunk => o.type === 'chunk')
    assets = result.output.filter((o): o is Rollup.OutputAsset => o.type === 'asset')
  }, 120_000)
  afterAll(() => rmSync(outDir, { recursive: true, force: true }))

  it('keeps every campaign page out of the scripts', () => {
    for (const c of listCampaigns()) {
      // The first and last few pages' text (titles can be shared with UI strings).
      const pages = [...c.pages.slice(0, 2), ...c.pages.slice(-5)].map((p) => p.text.slice(0, 80))
      for (const text of pages) {
        const leaks = chunks.filter((k) => k.code.includes(text)).map((k) => k.fileName)
        expect(leaks, `${c.id}: "${text}" leaked into a script`).toEqual([])
      }
    }
  })

  // Monthly pack files (issue #95): a manifest plus one file per authored month.
  const filesOf = (id: string) => assets.filter((a) => a.fileName.startsWith(`packs/${id}/`))
  const manifestOf = (id: string) => filesOf(id).find((a) => /\/[0-9a-f]{12}\.json$/.test(a.fileName))!
  const monthsOf = (id: string) => filesOf(id).filter((a) => /\/m\d\d-[0-9a-f]{12}\.json$/.test(a.fileName))
  const json = (a: Rollup.OutputAsset) => JSON.parse(String(a.source))

  it('writes each campaign as one manifest plus one content-hashed file per month, which assemble into the pack exactly', () => {
    for (const c of listCampaigns()) {
      const manifest = json(manifestOf(c.id)) as PackManifest
      const months = monthsOf(c.id)
      expect(filesOf(c.id).length, c.id).toBe(months.length + 1)
      expect(months.map((m) => m.fileName.split('/')[2]).sort(), c.id).toEqual(manifest.months.map((r) => r.file).sort())
      expect(manifest.stamp, c.id).toBe(packVersion(c))
      let assembled = fromManifest(manifest)
      for (const ref of manifest.months) assembled = withMonth(assembled, ref, json(months.find((m) => m.fileName.endsWith(`/${ref.file}`))!) as MonthChunk)
      const { lastFight: _, ...rest } = assembled
      expect(contentById(rest), c.id).toEqual(contentById(JSON.parse(JSON.stringify(c))))
    }
  })

  it('never puts a page in the manifest or in an earlier month’s file', () => {
    for (const c of listCampaigns()) {
      const manifest = String(manifestOf(c.id).source)
      const files = monthsOf(c.id).map((m) => ({ month: (json(m) as MonthChunk).month, text: String(m.source) }))
      const monthOf = (i: number) => Number(authoredDate(c, i).slice(5, 7))
      c.pages.forEach((p, i) => {
        const text = JSON.stringify(p.text).slice(0, 80)
        expect(manifest.includes(text), `${c.id}: page ${p.id} text in the manifest`).toBe(false)
        for (const f of files.filter((x) => x.month < monthOf(i))) {
          // A line repeated word-for-word on a page of that earlier month is not a leak.
          const repeated = c.pages.some((q, k) => monthOf(k) === f.month && JSON.stringify(q.text).startsWith(text))
          if (!repeated) expect(f.text.includes(text), `${c.id}: month ${monthOf(i)} page ${p.id} in month ${f.month}'s file`).toBe(false)
        }
      })
      // Page ids can be descriptive (e.g. Brightwatch's), so the manifest carries none of them either.
      // (Brightwatch's first page shares the campaign's own id, which the manifest has anyway.)
      for (const p of c.pages.filter((x) => x.id !== c.id)) expect(manifest.includes(JSON.stringify(p.id)), `${c.id}: page id ${p.id} in the manifest`).toBe(false)
    }
  }, 30_000) // walks every campaign's pages: slow under a full parallel run

  it('tells the app every manifest file name (month names come from the manifest), and keeps the schema out of the entry', () => {
    const entry = chunks.find((c) => c.isEntry && c.fileName.includes('play'))!
    const all = chunks.map((k) => k.code).join('\n')
    for (const c of listCampaigns()) {
      expect(all, c.id).toContain(manifestOf(c.id).fileName.split('/')[2])
      for (const m of monthsOf(c.id)) expect(all.includes(m.fileName.split('/')[2]), m.fileName).toBe(false)
    }
    expect(entry.code).not.toContain('Unrecognized key')
  })
})
