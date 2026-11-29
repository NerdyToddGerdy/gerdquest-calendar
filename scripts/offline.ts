// Build-time half of offline play (issue #94): works out exactly which files
// the service worker precaches, and renders sw.js from scripts/sw-template.js.
// Used by vite.config.ts; kept separate so it can be unit-tested.
import { createHash } from 'node:crypto'

/** One emitted file: its path from the site root, and its contents. */
export interface BuiltFile {
  fileName: string
  source: string | Uint8Array
}

/** Never precached: crawler files, the 404 page, source maps, the social image, licence texts and the worker itself. */
const SKIP = [/^404\.html$/, /^robots\.txt$/, /^sitemap\.xml$/, /\.map$/, /^og\.png$/, /\.txt$/, /^sw\.js$/]

/** Campaign packs are cached at runtime (cache-first), never precached. */
export const isPack = (fileName: string) => fileName.startsWith('packs/')

const norm = (n: string) => n.replaceAll('\\', '/')

/**
 * The app shell: every built page, script, stylesheet, font, icon and the
 * manifest, as paths relative to the site root (the worker's scope). Sorted so
 * the list is stable.
 */
export function precacheList(files: BuiltFile[]): string[] {
  const names = files.map((f) => norm(f.fileName)).filter((n) => !isPack(n) && !SKIP.some((re) => re.test(n)))
  return [...new Set(names)].sort()
}

/** Every pack file the build wrote, so the worker can pre-fetch a campaign's packs and drop stale ones. */
export function packList(files: BuiltFile[]): string[] {
  return [...new Set(files.map((f) => norm(f.fileName)).filter(isPack))].sort()
}

/** A short hash of every precached and pack file's name and contents: it changes whenever any of them does. */
export function cacheVersion(files: BuiltFile[]): string {
  const keep = new Set([...precacheList(files), ...packList(files)])
  const h = createHash('sha256')
  for (const f of [...files].sort((a, b) => (norm(a.fileName) < norm(b.fileName) ? -1 : 1))) {
    if (!keep.has(norm(f.fileName))) continue
    h.update(norm(f.fileName)).update('\0').update(f.source).update('\0')
  }
  return h.digest('hex').slice(0, 12)
}

/** Fill the worker template's placeholders. */
export function renderServiceWorker(template: string, files: BuiltFile[]): string {
  const fill: Record<string, string> = {
    __VERSION__: JSON.stringify(cacheVersion(files)),
    __PRECACHE__: JSON.stringify(precacheList(files)),
    __PACKS__: JSON.stringify(packList(files)),
  }
  let out = template
  for (const [k, v] of Object.entries(fill)) {
    if (!out.includes(k)) throw new Error(`sw template is missing ${k}`)
    out = out.replaceAll(k, v)
  }
  return out
}
