// The Campaign JSON section's live check: the engine's own checks on the
// editor's text as you type, before it's applied. A worker because the
// checks need the whole content catalog, which the studio page never loads.
// (Whether pictures were uploaded is checked by the server once applied.)
import '@questender/engine/content/catalog'
import { KNOWN_IDS } from '@questender/engine/content'
import { PackError, parsePack } from '@questender/engine/packSchema'
import { PACK_FORMAT } from '@questender/engine/packFormat'

export interface PackCheckRequest {
  seq: number
  pack: Record<string, unknown>
}
export interface PackCheckResult {
  seq: number
  problems: string[]
}

self.onmessage = (e: MessageEvent<PackCheckRequest>) => {
  const { seq, pack } = e.data
  let problems: string[] = []
  try {
    // As it will be saved: the newest format (see toSaved).
    parsePack({ ...pack, packFormat: Math.max(Number(pack.packFormat) || 1, PACK_FORMAT) }, KNOWN_IDS)
  } catch (err) {
    problems = err instanceof PackError ? err.problems : [`(root): ${(err as Error).message}`]
  }
  self.postMessage({ seq, problems } satisfies PackCheckResult)
}
