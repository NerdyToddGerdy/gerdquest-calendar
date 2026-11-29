import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { runnerImport, type Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { renderServiceWorker, type BuiltFile } from './scripts/offline.ts'

// Where the site lives. Used for absolute URLs that cannot be relative
// (Open Graph tags, sitemap.xml, robots.txt) and for 404.html, which GitHub
// Pages serves from any depth. For the planned custom domain, build with
//   SITE_URL=https://gerdquest.example/ SITE_BASE=/ npm run build
const SITE_URL = (process.env.SITE_URL ?? 'https://nerdytoddgerdy.github.io/gerdquest-calendar/').replace(/\/?$/, '/')
const SITE_BASE = (process.env.SITE_BASE ?? '/gerdquest-calendar/').replace(/\/?$/, '/')

// Replaces __SITE_URL__ / __SITE_BASE__ in every page and emits robots.txt and
// sitemap.xml. In dev both resolve to the local server.
function sitePlugin(command: string): Plugin {
  const build = command === 'build'
  const url = build ? SITE_URL : '/'
  const base = build ? SITE_BASE : '/'
  return {
    name: 'gerdquest-site',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('__SITE_URL__', url).replaceAll('__SITE_BASE__', base) },
    generateBundle() {
      if (!build) return
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nDisallow: ${new URL(SITE_BASE, SITE_URL).pathname}play/\n\nSitemap: ${SITE_URL}sitemap.xml\n` })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}</loc></url>\n  <url><loc>${SITE_URL}privacy.html</loc></url>\n  <url><loc>${SITE_URL}terms.html</loc></url>\n</urlset>\n`,
      })
    },
  }
}

// Campaign packs as data (issue #90). A build writes every bundled campaign
// pack to packs/<id>/<hash>.json, and the app fetches those (see
// src/campaignPacks.ts) instead of importing pages as JS. The hash is of the
// whole file, so a pack's URL changes whenever any of it does and can be
// cached forever. __PACK_FILES__ tells the app each pack's file name, and
// __PACKS_AS_JSON__ is false in dev and tests, which import packs from source.
async function bundledPacks(): Promise<{ id: string; file: string; json: string }[]> {
  const { module } = await runnerImport<{ ALL_PACKS: { id: string }[] }>('./packages/engine/src/content/allPacks.ts', {
    configFile: false,
    logLevel: 'silent',
  })
  return module.ALL_PACKS.map((c) => {
    const json = JSON.stringify(c)
    return { id: c.id, file: `${createHash('sha256').update(json).digest('hex').slice(0, 12)}.json`, json }
  })
}

function packsPlugin(packs: { id: string; file: string; json: string }[]): Plugin {
  return {
    name: 'gerdquest-packs',
    generateBundle() {
      for (const p of packs) this.emitFile({ type: 'asset', fileName: `packs/${p.id}/${p.file}`, source: p.json })
    },
  }
}

// Offline play (issue #94). After everything else is emitted, write sw.js at
// the site root with the exact list of files to precache: every built page,
// script and stylesheet, plus the public/ files (fonts, icons, manifest).
// See scripts/offline.ts and scripts/sw-template.js.
function offlinePlugin(command: string): Plugin {
  let publicDir = ''
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? walk(p) : [p]
    })
  return {
    name: 'gerdquest-offline',
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        if (command !== 'build') return
        const files: BuiltFile[] = Object.values(bundle).map((o) => ({ fileName: o.fileName, source: o.type === 'chunk' ? o.code : o.source }))
        if (publicDir) for (const p of walk(publicDir)) files.push({ fileName: relative(publicDir, p), source: readFileSync(p) })
        const template = readFileSync(resolve(import.meta.dirname, 'scripts/sw-template.js'), 'utf8')
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: renderServiceWorker(template, files) })
      },
    },
  }
}

// https://vite.dev/config/
// Builds use relative asset paths so the game works from a sub-path
// such as GitHub Pages (https://<user>.github.io/gerdquest-calendar/).
// Pages: index.html (landing), play/index.html (the game), 404.html.
export default defineConfig(async ({ command }) => {
  const packs = command === 'build' ? await bundledPacks() : []
  return {
  base: command === 'build' ? './' : '/',
  define: {
    __PACKS_AS_JSON__: JSON.stringify(command === 'build'),
    // The service worker is registered only in builds (src/offline.ts).
    __OFFLINE__: JSON.stringify(command === 'build'),
    __PACK_FILES__: JSON.stringify(Object.fromEntries(packs.map((p) => [p.id, p.file]))),
  },
  plugins: [react(), sitePlugin(command), packsPlugin(packs), offlinePlugin(command)],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        play: resolve(import.meta.dirname, 'play/index.html'),
        privacy: resolve(import.meta.dirname, 'privacy.html'),
        terms: resolve(import.meta.dirname, 'terms.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
  test: { setupFiles: ['./tests/setup.ts'], exclude: [...configDefaults.exclude, 'tests/e2e/**', 'infra/**'] },
  }
})
