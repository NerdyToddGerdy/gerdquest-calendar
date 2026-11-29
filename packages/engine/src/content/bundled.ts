// The bundled free campaigns, registered with the engine at runtime.
//
// Importing this module registers the shared base content and every bundled
// campaign's catalog entry (catalog.ts), and says how to fetch each pack with a
// dynamic import() (packs.ts). Nothing here loads a pack: call loadCampaign(id)
// first. The web app's production build fetches the same packs as JSON instead
// (src/campaignPacks.ts).
import { registerCampaignLoader } from '../engine/campaign'
import { BUNDLED_CATALOG } from './catalog'
import { BUNDLED_PACKS } from './packs'

export { BUNDLED_CATALOG }

for (const e of BUNDLED_CATALOG) {
  const load = BUNDLED_PACKS[e.id]
  if (!load) throw new Error(`No bundled pack for catalog entry ${e.id}`)
  registerCampaignLoader(e.id, load)
}
