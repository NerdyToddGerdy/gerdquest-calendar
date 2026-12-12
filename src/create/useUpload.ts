import { useState } from 'react'
import { MAX_SIDE, sha256Hex, toBase64, toWebp } from './images'
import type { StudioClient } from './studioClient'

/**
 * Uploading a picture from the studio: the file is shrunk to WebP, named by
 * its hash and sent to the studio server. `upload` resolves to the key a pack
 * names it by (null on failure, with `error` set). Until the image host serves
 * it, `preview(key)` gives a local copy to show.
 */
export function useUpload(client: StudioClient | null, maxSide = MAX_SIDE) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [local, setLocal] = useState<{ key: string; url: string } | null>(null)

  async function upload(file: File | undefined): Promise<string | null> {
    if (!file || !client) return null
    setBusy(true)
    setError(null)
    try {
      const bytes = await toWebp(file, maxSide)
      const hash = await sha256Hex(bytes)
      const { key } = await client.uploadImage(hash, toBase64(bytes))
      setLocal({ key, url: URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/webp' })) })
      return key
    } catch (e) {
      setError((e as Error).message)
      return null
    } finally {
      setBusy(false)
    }
  }

  const preview = (key: string) => (local?.key === key ? local.url : null)
  return { busy, error, upload, preview }
}
