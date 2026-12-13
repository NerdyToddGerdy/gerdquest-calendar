// Where uploaded page images live (pack format 3). A pack only ever names a
// content-hashed key (img/<sha256>.webp, checked by the pack schema); this
// joins it to the app's own assets host. The host is public, like the other
// VITE_* URLs. Without it, pages show their drawn scene.
import { IMAGE_KEY } from '@questender/engine/images'
import type { PictureFrame } from '@questender/engine/types'

const host = (import.meta.env.VITE_ASSETS_URL as string | undefined)?.replace(/\/+$/, '') || null

/** The URL of an uploaded image, or null if there is no assets host or the key isn't one the schema allows. */
export function imageUrl(key: string, base: string | null = host): string | null {
  return base && IMAGE_KEY.test(key) ? `${base}/${key}` : null
}

/** Each frame's width / height. */
export const FRAME_RATIOS: Record<PictureFrame, number> = { wide: 16 / 9, square: 1, tall: 3 / 4 }

/** The scene box's width / height for a picture in `frame`: the classic 2:1 banner without one. */
export const frameRatio = (frame: PictureFrame | undefined): number => (frame ? FRAME_RATIOS[frame] : 2)

/** Where a page picture's crop sits (CSS object-position / background-position); the centre when it has no focus. */
export function focusPosition(focus: { x: number; y: number } | undefined): string {
  return focus ? `${focus.x}% ${focus.y}%` : '50% 50%'
}
