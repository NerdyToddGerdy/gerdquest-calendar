// Every bundled campaign pack, imported eagerly, in catalog order. For build
// tooling and Node (the build writes these out as JSON); apps should use the
// lazy loaders in packs.ts instead.
import type { Campaign } from '../engine/types'
import { brightwatch } from './campaigns/brightwatch'
import { emberRoad } from './campaigns/emberroad'
import { halcyon } from './campaigns/halcyon'
import { starwake } from './campaigns/starwake'
import { verdant } from './campaigns/verdant'
import { santa } from './campaigns/santa'
import { newyear } from './campaigns/newyear'
import { thaw } from './campaigns/thaw'
import { bottledwind } from './campaigns/bottledwind'
import { tutorial } from './campaigns/tutorial'

export const ALL_PACKS: Campaign[] = [brightwatch, emberRoad, halcyon, starwake, verdant, santa, newyear, thaw, bottledwind, tutorial]
