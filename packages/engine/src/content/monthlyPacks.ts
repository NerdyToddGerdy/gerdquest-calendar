// The files a build writes for the bundled campaigns (issue #95): per campaign,
// a manifest at packs/<id>/<hash>.json and one file per authored month at
// packs/<id>/m<MM>-<hash>.json. `hash` names a file from its contents, so every
// URL changes whenever its file does and can be cached forever.
import { splitPack, type MonthChunk } from '../engine/packChunks'
import { ALL_PACKS } from './allPacks'

export interface PackFile {
  campaignId: string
  /** Path under the site root, e.g. packs/verdant/3f2a….json. */
  path: string
  json: string
  /** The authored month a month file holds; absent for the manifest. */
  month?: number
}

export function monthlyPackFiles(hash: (text: string) => string): { files: PackFile[]; manifests: Record<string, string> } {
  const files: PackFile[] = []
  const manifests: Record<string, string> = {}
  for (const c of ALL_PACKS) {
    const { manifest } = splitPack(c, (chunk: MonthChunk) => {
      const json = JSON.stringify(chunk)
      const file = `m${String(chunk.month).padStart(2, '0')}-${hash(json)}.json`
      files.push({ campaignId: c.id, path: `packs/${c.id}/${file}`, json, month: chunk.month })
      return file
    })
    const json = JSON.stringify(manifest)
    const file = `${hash(json)}.json`
    manifests[c.id] = file
    files.push({ campaignId: c.id, path: `packs/${c.id}/${file}`, json })
  }
  return { files, manifests }
}
