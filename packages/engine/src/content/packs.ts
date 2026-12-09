// The bundled campaigns' packs (pages and own content), each behind a dynamic
// import() so bundlers emit one chunk per campaign. Used in Node (tests, the
// sim, a future bot or Lambda), in dev, and by the build to write each pack
// out as JSON (dist/packs/<id>/<hash>.json).
import type { Campaign } from '../engine/types'

export const BUNDLED_PACKS: Record<string, () => Promise<Campaign>> = {
  brightwatch: () => import('./campaigns/brightwatch').then((m) => m.brightwatch),
  emberroad: () => import('./campaigns/emberroad').then((m) => m.emberRoad),
  halcyon: () => import('./campaigns/halcyon').then((m) => m.halcyon),
  starwake: () => import('./campaigns/starwake').then((m) => m.starwake),
  verdant: () => import('./campaigns/verdant').then((m) => m.verdant),
  santa: () => import('./campaigns/santa').then((m) => m.santa),
  newyear: () => import('./campaigns/newyear').then((m) => m.newyear),
  thaw: () => import('./campaigns/thaw').then((m) => m.thaw),
  bottledwind: () => import('./campaigns/bottledwind').then((m) => m.bottledwind),
  tutorial: () => import('./campaigns/tutorial').then((m) => m.tutorial),
}
