// Page pictures for the studio: resized in the browser to WebP (at most
// MAX_SIDE pixels on the long side and MAX_IMAGE_BYTES), named by the SHA-256
// of the bytes, then uploaded. The server checks all three again.
import { MAX_IMAGE_BYTES } from '@gerdquest/api-types/studio'

export const MAX_SIDE = 1600
/** Hero and foe pictures show small (cards, scenes): a smaller long side keeps them quick to load. */
export const PORTRAIT_SIDE = 800

/** The size to draw at: the long side at most `max`, never upscaled. */
export function fitWithin(w: number, h: number, max = MAX_SIDE): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

export async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** A picked file as WebP bytes (long side at most `maxSide`), small enough to upload. Throws with a message a creator can act on. */
export async function toWebp(file: Blob, maxSide = MAX_SIDE): Promise<Uint8Array<ArrayBuffer>> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That file isn’t a picture this browser can open.')
  })
  const { w, h } = fitWithin(bitmap.width, bitmap.height, maxSide)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  for (const quality of [0.85, 0.75, 0.6, 0.45]) {
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', quality))
    if (!blob || blob.type !== 'image/webp') throw new Error('This browser can’t save WebP pictures. Try a current Chrome, Edge, Firefox or Safari.')
    if (blob.size <= MAX_IMAGE_BYTES) return new Uint8Array(await blob.arrayBuffer())
  }
  throw new Error('That picture is still over 1 MB after shrinking. Try a simpler one.')
}

/** A picture file's width / height, or null if the browser can't read it here. */
export async function shapeOf(file: File): Promise<number | null> {
  try {
    const bitmap = await createImageBitmap(file)
    const shape = bitmap.width / bitmap.height
    bitmap.close()
    return shape > 0 ? shape : null
  } catch {
    return null
  }
}
