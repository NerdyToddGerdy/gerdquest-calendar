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

// Anything named VITE_* is baked into the JavaScript every player downloads,
// so it is public. Refuse to build if one is named like a credential: real
// secrets stay server-side or in CI (see infra/cdk/README.md).
export function secretLikeViteVars(env: Record<string, string | undefined>): string[] {
  return Object.keys(env).filter((k) => k.startsWith('VITE_') && /SECRET|PASSWORD|PASSPHRASE|PRIVATE|TOKEN|API_?KEY|ACCESS_?KEY|CREDENTIAL/i.test(k))
}
const leaky = secretLikeViteVars(process.env)
if (leaky.length) throw new Error(`Refusing to build: ${leaky.join(', ')} would be published in the game's code. Keep secrets out of VITE_* variables.`)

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
      // SITE_NOINDEX: the dev site (dev.calendar.nerdygerdy.net) is kept out of search engines entirely.
      const robots = process.env.SITE_NOINDEX
        ? 'User-agent: *\nDisallow: /\n'
        : `User-agent: *\nAllow: /\nDisallow: ${new URL(SITE_BASE, SITE_URL).pathname}play/\nDisallow: ${new URL(SITE_BASE, SITE_URL).pathname}create/\n\nSitemap: ${SITE_URL}sitemap.xml\n`
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}</loc></url>\n  <url><loc>${SITE_URL}privacy.html</loc></url>\n  <url><loc>${SITE_URL}terms.html</loc></url>\n  <url><loc>${SITE_URL}store/</loc></url>\n</urlset>\n`,
      })
    },
  }
}

// Campaign packs as data (issues #90, #95). A build writes each bundled
// campaign as a manifest (packs/<id>/<hash>.json: everything but page bodies)
// plus one file per authored month (packs/<id>/m<MM>-<hash>.json), and the app
// fetches only the months its runs have reached (see src/campaignPacks.ts).
// Hashes are of each file's contents, so URLs can be cached forever.
// __PACK_FILES__ tells the app each manifest's file name, and
// __PACKS_AS_JSON__ is false in dev and tests, which import packs from source.
type BuiltPacks = { files: { path: string; json: string }[]; manifests: Record<string, string> }

async function bundledPacks(): Promise<BuiltPacks> {
  const { module } = await runnerImport<{ monthlyPackFiles: (hash: (text: string) => string) => BuiltPacks }>('./packages/engine/src/content/monthlyPacks.ts', {
    configFile: false,
    logLevel: 'silent',
  })
  return module.monthlyPackFiles((text) => createHash('sha256').update(text).digest('hex').slice(0, 12))
}

function packsPlugin(packs: BuiltPacks): Plugin {
  return {
    name: 'gerdquest-packs',
    generateBundle() {
      for (const f of packs.files) this.emitFile({ type: 'asset', fileName: f.path, source: f.json })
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
  const packs: BuiltPacks = command === 'build' ? await bundledPacks() : { files: [], manifests: {} }
  return {
  base: command === 'build' ? './' : '/',
  define: {
    __PACKS_AS_JSON__: JSON.stringify(command === 'build'),
    __PACK_FILES__: JSON.stringify(packs.manifests),
    // The service worker is registered only in builds (src/offline.ts).
    __OFFLINE__: JSON.stringify(command === 'build'),
    // The app's version, so the always-loaded code needn't carry the whole changelog (src/appVersion.ts).
    __APP_VERSION__: JSON.stringify((JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8')) as { version: string }).version),
  },
  plugins: [react(), sitePlugin(command), packsPlugin(packs), offlinePlugin(command)],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        play: resolve(import.meta.dirname, 'play/index.html'),
        // The campaign studio (ADR 0007): its own page, never loaded by the game.
        create: resolve(import.meta.dirname, 'create/index.html'),
        privacy: resolve(import.meta.dirname, 'privacy.html'),
        terms: resolve(import.meta.dirname, 'terms.html'),
        // A shareable address for the Bookshop (#3): it opens the game's Bookshop.
        store: resolve(import.meta.dirname, 'store/index.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
  test: { setupFiles: ['./tests/setup.ts'], exclude: [...configDefaults.exclude, 'tests/e2e/**', 'infra/**', '.claude/**'] },
  }
})
