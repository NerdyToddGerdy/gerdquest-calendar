// @vitest-environment node
// Pack formats and safe pack updates (issue #3): an app refuses a pack it
// can't run (newer format, unknown ruleset) with an "update" message, a pack
// update must keep every existing page in place, and the pack:check tool
// validates monthly files exactly as the app loads them.
import { describe, expect, it } from 'vitest'
import { campaign, loadCampaign, registerCampaignLoader } from '@questender/engine/campaign'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { KNOWN_IDS } from '@questender/engine/content'
import { checkPack, layoutOf, layoutProblems, PACK_FORMAT } from '@questender/engine/content/packTools'
import { pageLayout, splitPack } from '@questender/engine/packChunks'
import { tooNewProblems } from '@questender/engine/packFormat'
import { PackError, PackTooNewError, parseManifest, parsePack } from '@questender/engine/packSchema'
import type { Campaign } from '@questender/engine/types'

const json = <T>(x: T): T => JSON.parse(JSON.stringify(x))
const thaw = () => json(campaign('thaw'))

/** A pack as built: its manifest and month files (by name). */
function built(c: Campaign) {
  const files = new Map<string, unknown>()
  const { manifest } = splitPack(c, (chunk) => {
    const name = `m${chunk.month}.json`
    files.set(name, json(chunk))
    return name
  })
  const read = async (f: string) => {
    if (!files.has(f)) throw new Error(`missing ${f}`)
    return files.get(f)
  }
  return { manifest: json(manifest), files, read }
}

describe('pack format', () => {
  it('bundled packs need no newer format than this app reads', () => {
    for (const e of BUNDLED_CATALOG) expect(campaign(e.id).packFormat ?? 1).toBeLessThanOrEqual(PACK_FORMAT)
  })

  it('accepts a pack that names the current format', () => {
    expect(parsePack({ ...thaw(), packFormat: PACK_FORMAT }, KNOWN_IDS, 'thaw').packFormat).toBe(PACK_FORMAT)
  })

  it('refuses a newer format or an unknown ruleset with an update message, before strict checks', () => {
    // An unknown field too: the newer format is what's reported, not the field.
    const newer = { ...thaw(), packFormat: PACK_FORMAT + 1, rulesetId: 'orbital', laterField: true }
    const err = (() => {
      try {
        parsePack(newer, KNOWN_IDS, 'thaw')
      } catch (e) {
        return e
      }
    })()
    expect(err).toBeInstanceOf(PackTooNewError)
    expect(err).toBeInstanceOf(PackError)
    const e = err as PackTooNewError
    expect(e.needsUpdate).toBe(true)
    expect(e.message).toBe('"Letters Before the Thaw" needs a newer version of GerdQuest Calendar. Reload the page to update.')
    expect(e.problems).toEqual([`packFormat: needs format ${PACK_FORMAT + 1}; this app reads up to ${PACK_FORMAT}`, 'rulesetId: this app has no "orbital" ruleset'])
  })

  it('refuses a too-new manifest the same way', () => {
    const { manifest } = built(campaign('thaw'))
    expect(() => parseManifest({ ...manifest, packFormat: PACK_FORMAT + 1 }, KNOWN_IDS, 'thaw')).toThrow(PackTooNewError)
  })

  it('only looks at packFormat and rulesetId', () => {
    expect(tooNewProblems(null)).toEqual([])
    expect(tooNewProblems({ packFormat: '9', rulesetId: 3 })).toEqual([])
    expect(tooNewProblems({ rulesetId: 'toString' })).toEqual(['rulesetId: this app has no "toString" ruleset'])
  })

  it('a too-new pack fails to load with the update message the app shows', async () => {
    registerCampaignLoader('from-the-future', async () => ({ ...thaw(), id: 'from-the-future', packFormat: PACK_FORMAT + 1 }))
    await expect(loadCampaign('from-the-future')).rejects.toThrow('needs a newer version of GerdQuest Calendar')
  })
})

describe('pack updates keep saves working', () => {
  const layout = (c: Campaign) => layoutOf(c)

  it('the same pack, or one with pages added at the end, is fine', () => {
    const c = thaw()
    expect(layoutProblems(layout(c), layout(c))).toEqual([])
    const longer = { ...c, pages: [...c.pages, { ...c.pages.at(-1)!, id: 'extra', month: undefined, day: undefined }] }
    expect(layoutProblems(layout(c), layout(longer))).toEqual([])
  })

  it('a removed page, a moved page, or a new id, first date or ruleset is not', () => {
    const c = thaw()
    const cut = { ...c, pages: c.pages.filter((_, i) => i !== c.pages.length - 1) }
    expect(layoutProblems(layout(c), layout(cut))).toEqual([`has ${cut.pages.length} pages, but the previous version had ${c.pages.length}; pages can be added at the end, never removed`])
    const moved = { ...c, pages: c.pages.map((p, i) => (i === 1 ? { ...p, span: 2 } : p)) }
    expect(layoutProblems(layout(c), layout(moved))[0]).toMatch(/^page 2 moved from 2\/2 to 2\/2 \(\+1\);/)
    const other = { ...c, id: 'thaw2', firstDate: '2025-02-01', rulesetId: 'classic' as const }
    expect(layoutProblems(layout(c), layout(other))).toEqual([
      'id changed from "thaw" to "thaw2"',
      `firstDate changed from "${c.firstDate}" to "2025-02-01"`,
      'rulesetId changed from "modern" to "classic"',
    ])
  })

  it("a manifest's layout matches its whole pack's, for every bundled campaign", () => {
    for (const e of BUNDLED_CATALOG) {
      const c = campaign(e.id)
      expect(layoutOf(built(c).manifest)).toEqual(layoutOf(c))
      expect(pageLayout(c)).toHaveLength(c.pages.length)
    }
  })
})

describe('pack:check', () => {
  it('checks a whole pack', async () => {
    const r = await checkPack(thaw(), () => Promise.reject(new Error('no month files for a whole pack')))
    expect(r.campaign.id).toBe('thaw')
    expect(r.files).toEqual([])
  })

  it('checks a monthly pack and every month file, ending with the same pages', async () => {
    const c = campaign('verdant')
    const { manifest, files, read } = built(c)
    const r = await checkPack(manifest, read)
    expect(r.files).toEqual([...files.keys()])
    expect(r.campaign.pages).toEqual(json(c.pages))
    expect(r.layout).toEqual(layoutOf(c))
  })

  it('fails on a missing or broken month file', async () => {
    const { manifest, files, read } = built(campaign('thaw'))
    const [first, second] = [...files.keys()]
    files.delete(second!)
    await expect(checkPack(manifest, read)).rejects.toThrow(`missing ${second}`)
    const chunk = files.get(first!) as { pages: { combat?: { enemies: string[] } }[] }
    chunk.pages.find((p) => p.combat)!.combat!.enemies = ['nobody']
    await expect(checkPack(manifest, read)).rejects.toThrow('unknown enemy "nobody"')
  })
})
