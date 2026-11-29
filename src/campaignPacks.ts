// Where the web app gets campaign packs from (issue #90).
//
// A production build fetches each pack as JSON from packs/<id>/<hash>.json
// (written by the build; see vite.config.ts), so pages ship as data, not code,
// and the same files could later be served from storage. The engine validates
// whatever arrives (packages/engine/src/engine/packSchema.ts) before it's used.
// In dev and tests, packs are imported from source so edits hot-reload.
import { registerCampaignLoader } from '@questender/engine/campaign'
import { BUNDLED_CATALOG } from '@questender/engine/content/catalog'

declare const __PACKS_AS_JSON__: boolean
declare const __PACK_FILES__: Record<string, string>

// Packs sit next to assets/, so resolve against this script: works from any base path.
// (Kept in a variable: Vite rewrites `new URL(template, import.meta.url)` into an asset glob.)
const here = import.meta.url

async function fetchPack(id: string, file: string): Promise<unknown> {
  const res = await fetch(new URL(`../packs/${id}/${file}`, here))
  if (!res.ok) throw new Error(`Couldn't load the ${id} campaign (HTTP ${res.status})`)
  return res.json()
}

for (const e of BUNDLED_CATALOG) {
  registerCampaignLoader(e.id, () => {
    if (!__PACKS_AS_JSON__) return import('@questender/engine/content/packs').then((m) => m.BUNDLED_PACKS[e.id]!())
    const file = __PACK_FILES__[e.id]
    if (!file) return Promise.reject(new Error(`No built pack for campaign ${e.id}`))
    return fetchPack(e.id, file)
  })
}
