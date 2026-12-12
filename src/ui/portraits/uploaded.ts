// Pictures a campaign's creator uploaded in the studio for its own heroes and
// foes (pack format 3). They win over the imported and drawn portraits, which
// stay as the fallback when the picture can't load (offline, no image host).
import { enemy, hasContent, heroDef } from '@questender/engine/content'
import type { DayImage } from '@questender/engine/types'
import { imageUrl } from '../imageUrl'

/** The uploaded picture of this hero or foe, if it has one and the image host is set up (`host`: for tests). */
export function uploadedPortrait(id: string, host?: string | null): { src: string; alt: string } | null {
  const image: DayImage | undefined = hasContent('heroes', id) ? heroDef(id).image : hasContent('enemies', id) ? enemy(id).image : undefined
  const src = image ? imageUrl(image.key, host) : null
  return src && image ? { src, alt: image.alt } : null
}
