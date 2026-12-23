// Pictures a campaign's creator uploaded in the studio for its own heroes,
// foes (pack format 3) and friends (format 6). They win over the imported and drawn portraits, which
// stay as the fallback when the picture can't load (offline, no image host).
import { enemy, friendDef, hasContent, heroDef } from '@questender/engine/content'
import type { DayImage } from '@questender/engine/types'
import { imageUrl } from '../imageUrl'
import { hasPortrait } from './art'

/** The uploaded picture of this hero, foe or friend, if it has one and the image host is set up (`host`: for tests). */
export function uploadedPortrait(id: string, host?: string | null): { src: string; alt: string } | null {
  const image: DayImage | undefined = hasContent('heroes', id)
    ? heroDef(id).image
    : hasContent('enemies', id)
      ? enemy(id).image
      : hasContent('friends', id)
        ? friendDef(id).image
        : undefined
  const src = image ? imageUrl(image.key, host) : null
  return src && image ? { src, alt: image.alt } : null
}

/** Is this foe a boss? One with hand-drawn art, or one its creator marked as a boss in the studio. */
export const isBoss = (id: string): boolean => hasPortrait(id) || (hasContent('enemies', id) && !!enemy(id).boss)
