// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { build, type Rollup } from 'vite'
import { listCampaigns } from '@questender/engine/campaign'

// Campaign pages ship as data, not code (issue #90): each pack is a JSON file
// at packs/<id>/<hash>.json that the app fetches when the campaign is opened.
// No JS chunk may contain pages: that keeps the first load small and stops
// anyone reading future pages out of the scripts.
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

  it('writes each campaign once as a JSON pack that round-trips exactly', () => {
    for (const c of listCampaigns()) {
      const files = assets.filter((a) => a.fileName.startsWith(`packs/${c.id}/`))
      expect(files.map((f) => f.fileName), c.id).toEqual([expect.stringMatching(new RegExp(`^packs/${c.id}/[0-9a-f]{12}\\.json$`))])
      expect(JSON.parse(String(files[0]!.source)), c.id).toEqual(JSON.parse(JSON.stringify(c)))
    }
  })

  it('tells the app every pack file name, and keeps the schema out of the entry', () => {
    const entry = chunks.find((c) => c.isEntry && c.fileName.includes('play'))!
    const all = chunks.map((k) => k.code).join('\n')
    for (const a of assets.filter((x) => x.fileName.startsWith('packs/'))) expect(all, a.fileName).toContain(a.fileName.split('/')[2])
    expect(entry.code).not.toContain('Unrecognized key')
  })
})
