// @vitest-environment node
// Offline play (issue #94): the service worker's precache list is generated
// from the build output, so it is always exact.
import { readFileSync } from 'node:fs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { build, type Rollup } from 'vite'
import { cacheVersion, packList, precacheList, renderServiceWorker, type BuiltFile } from '../scripts/offline'

const f = (fileName: string, source = fileName): BuiltFile => ({ fileName, source })
const TEMPLATE = readFileSync(new URL('../scripts/sw-template.js', import.meta.url), 'utf8')

describe('precache list', () => {
  const files = [
    f('play/index.html'), f('index.html'), f('privacy.html'), f('404.html'),
    f('assets/play-abc.js'), f('assets/play-abc.css'), f('assets/play-abc.js.map'),
    f('fonts/instrument-sans.woff2'), f('fonts/OFL-Inter.txt'), f('og.png'), f('icon-192.png'), f('site.webmanifest'),
    f('robots.txt'), f('sitemap.xml'), f('sw.js'),
    f('packs/santa/e2207ed2b522.json'), f('packs/verdant/m03-1a2b3c4d5e6f.json'),
  ]

  it('keeps pages, scripts, styles, fonts, icons and the manifest, sorted', () => {
    expect(precacheList(files)).toEqual([
      'assets/play-abc.css', 'assets/play-abc.js', 'fonts/instrument-sans.woff2', 'icon-192.png',
      'index.html', 'play/index.html', 'privacy.html', 'site.webmanifest',
    ])
  })

  it('leaves out packs, which are cached at runtime, whatever their layout', () => {
    expect(precacheList(files).some((n) => n.startsWith('packs/'))).toBe(false)
    expect(packList(files)).toEqual(['packs/santa/e2207ed2b522.json', 'packs/verdant/m03-1a2b3c4d5e6f.json'])
  })

  it('versions the cache by every kept file’s name and contents', () => {
    const v = cacheVersion(files)
    expect(v).toMatch(/^[0-9a-f]{12}$/)
    expect(cacheVersion([...files].reverse())).toBe(v)
    expect(cacheVersion(files.map((x) => (x.fileName === 'play/index.html' ? f(x.fileName, 'changed') : x)))).not.toBe(v)
    expect(cacheVersion(files.map((x) => (x.fileName === 'robots.txt' ? f(x.fileName, 'changed') : x)))).toBe(v)
  })

  it('fills every placeholder in the worker template', () => {
    const sw = renderServiceWorker(TEMPLATE, files)
    expect(sw).not.toMatch(/__(VERSION|PRECACHE|PACKS)__/)
    expect(sw).toContain(`const VERSION = "${cacheVersion(files)}"`)
    expect(sw).toContain('"play/index.html"')
    expect(() => renderServiceWorker('nothing here', files)).toThrow(/missing __VERSION__/)
  })

  it('the worker only talks to its own scope: no third-party URLs', () => {
    expect(TEMPLATE).not.toMatch(/https?:\/\//)
  })
})

describe('built sw.js', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'gerdquest-sw-'))
  let output: (Rollup.OutputChunk | Rollup.OutputAsset)[] = []
  beforeAll(async () => {
    output = ((await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true, write: false } })) as Rollup.RollupOutput).output
  }, 120_000)
  afterAll(() => rmSync(outDir, { recursive: true, force: true }))

  it('is emitted at the site root and precaches exactly the built shell and public files', () => {
    const sw = output.find((o) => o.fileName === 'sw.js') as Rollup.OutputAsset
    expect(sw).toBeTruthy()
    const list = JSON.parse(/const PRECACHE = (\[.*\])/.exec(String(sw.source))![1]!) as string[]
    const built = new Set(output.map((o) => o.fileName))
    // Every built page, script and stylesheet is in, and nothing that wasn't built (or isn't in public/).
    for (const o of output) if (/\.(js|css|html)$/.test(o.fileName) && !['sw.js', '404.html'].includes(o.fileName)) expect(list, o.fileName).toContain(o.fileName)
    for (const n of ['play/index.html', 'index.html', 'fonts/instrument-sans.woff2', 'fonts/fonts.css', 'site.webmanifest', 'icon-192.png', 'favicon.svg']) expect(list).toContain(n)
    for (const n of list) expect(built.has(n) || readFileSync(new URL(`../public/${n}`, import.meta.url)).length > 0, n).toBe(true)
    const packs = JSON.parse(/const PACKS = (\[.*\])/.exec(String(sw.source))![1]!) as string[]
    expect(packs.length).toBeGreaterThan(0)
    expect(packs.every((p) => built.has(p) && p.startsWith('packs/'))).toBe(true)
  })
})
