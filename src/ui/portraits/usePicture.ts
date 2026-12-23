import { useState } from 'react'
import { PORTRAIT_IMAGES } from './art'
import { uploadedPortrait } from './uploaded'

/** The picture to show for a character: an uploaded one (until it fails to load), else imported art. */
export function usePicture(id: string): { src: string | undefined; alt: string | undefined; onError: (() => void) | undefined } {
  const [failed, setFailed] = useState<string | null>(null)
  const up = uploadedPortrait(id)
  if (up && failed !== up.src) return { src: up.src, alt: up.alt, onError: () => setFailed(up.src) }
  return { src: PORTRAIT_IMAGES[id], alt: undefined, onError: undefined }
}
