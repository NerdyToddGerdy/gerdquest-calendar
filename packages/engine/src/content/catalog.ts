// The bundled free campaigns' catalog: the shared base content plus every
// bundled campaign's small entry, registered on import. No pages: those are
// packs, loaded on demand (see packs.ts for import(), or the web app's JSON
// loader in src/campaignPacks.ts).
import { registerCatalog } from '../engine/campaign'
import { registerContent } from '../engine/content'
import type { CampaignEntry } from '../engine/types'
import { ABILITIES } from './abilities'
import { ENEMIES } from './enemies'
import { HEROES } from './heroes'
import { ITEMS } from './items'
import { MEMBERS } from './members'
import { BRIGHTWATCH_ENTRY } from './campaigns/brightwatch/meta'
import { EMBER_ROAD_ENTRY } from './campaigns/emberroad/meta'
import { HALCYON_ENTRY } from './campaigns/halcyon/meta'
import { STARWAKE_ENTRY } from './campaigns/starwake/meta'
import { VERDANT_ENTRY } from './campaigns/verdant/meta'
import { SANTA_ENTRY } from './campaigns/santa/meta'
import { NEWYEAR_ENTRY } from './campaigns/newyear/meta'
import { THAW_ENTRY } from './campaigns/thaw/meta'
import { BOTTLEDWIND_ENTRY } from './campaigns/bottledwind/meta'
import { TUTORIAL_ENTRY } from './campaigns/tutorial/meta'

/** Every bundled campaign's catalog entry, in menu order. Add new campaigns here and in packs.ts. */
export const BUNDLED_CATALOG: CampaignEntry[] = [BRIGHTWATCH_ENTRY, EMBER_ROAD_ENTRY, HALCYON_ENTRY, STARWAKE_ENTRY, VERDANT_ENTRY, SANTA_ENTRY, NEWYEAR_ENTRY, THAW_ENTRY, BOTTLEDWIND_ENTRY, TUTORIAL_ENTRY]

registerContent('base', { abilities: ABILITIES, enemies: ENEMIES, heroes: HEROES, items: ITEMS, members: MEMBERS })
for (const e of BUNDLED_CATALOG) registerCatalog(e)
