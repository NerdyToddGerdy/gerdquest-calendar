// Check a campaign pack as files (issue #3): a whole pack, or a monthly
// manifest plus its month files. Used by `npm run pack:check` for packs made
// outside this repo (such as campaigns for sale), and by tests. Throws the same
// PackError the app would, so a pack that passes here loads in the app.
import { KNOWN_IDS } from './content'
import { isManifest, pageLayout } from './packChunks'
import type { PackLayout } from './packFormat'
import { parseManifest, parseMonth, parsePack } from './packSchema'
import type { Campaign } from './types'

export interface CheckedPack {
  campaign: Campaign
  layout: PackLayout
  /** Month files read, for a monthly pack. */
  files: string[]
}

/**
 * Validate the pack in `entry` (already parsed JSON). For a manifest,
 * `readMonth(file)` returns each month file's parsed JSON; files are named
 * relative to the manifest.
 */
export async function checkPack(entry: unknown, readMonth: (file: string) => Promise<unknown>, expectedId?: string): Promise<CheckedPack> {
  const id = expectedId ?? String((entry as { id?: unknown } | null)?.id ?? '?')
  if (!isManifest(entry)) {
    const c = parsePack(entry, KNOWN_IDS, expectedId)
    return { campaign: c, layout: { id: c.id, firstDate: c.firstDate, rulesetId: c.rulesetId, dates: pageLayout(c) }, files: [] }
  }
  const { manifest, campaign: stubs } = parseManifest(entry, KNOWN_IDS, id)
  let c = stubs
  for (const ref of manifest.months) c = parseMonth(await readMonth(ref.file), c, ref, KNOWN_IDS)
  const layout = { id: manifest.id, firstDate: manifest.firstDate, rulesetId: manifest.rulesetId, dates: manifest.dates }
  return { campaign: c, layout, files: manifest.months.map((r) => r.file) }
}

/** The layout of a previous version of a pack: its manifest or whole pack, read without full validation. */
export function layoutOf(data: unknown): PackLayout {
  if (isManifest(data)) return { id: data.id, firstDate: data.firstDate, rulesetId: data.rulesetId, dates: data.dates }
  const c = data as Campaign
  if (!c || !Array.isArray(c.pages)) throw new Error('Not a campaign pack or manifest')
  return { id: c.id, firstDate: c.firstDate, rulesetId: c.rulesetId, dates: pageLayout(c) }
}
