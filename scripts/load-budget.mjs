// Load-speed budget (CI): after `npm run build`, add up what each page needs
// before it can show anything (its entry script, the modules it preloads, its
// stylesheets), gzipped, plus what opening each campaign downloads (manifest
// and first month). Fails if anything is over its budget in load-budget.json.
//
//   node scripts/load-budget.mjs [dist]
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = resolve(process.argv[2] ?? 'dist')
const budget = JSON.parse(readFileSync(new URL('../load-budget.json', import.meta.url), 'utf8'))
const kb = (n) => n / 1024
const gz = (file) => gzipSync(readFileSync(file), { level: 9 }).length

/** Files a page loads up front: module entry, modulepreloads, stylesheets (local only). */
function firstLoad(page) {
  const html = readFileSync(join(dist, page), 'utf8')
  const refs = new Set()
  for (const m of html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)) refs.add(m[1])
  for (const m of html.matchAll(/<link[^>]+rel="(?:modulepreload|stylesheet)"[^>]+href="([^"]+)"/g)) refs.add(m[1])
  for (const m of html.matchAll(/<link[^>]+href="([^"]+)"[^>]+rel="(?:modulepreload|stylesheet)"/g)) refs.add(m[1])
  const files = [...refs].filter((r) => !/^https?:/.test(r)).map((r) => join(dirname(join(dist, page)), r.replace(/^__SITE_BASE__/, '')))
  const js = files.filter((f) => f.endsWith('.js'))
  const css = files.filter((f) => f.endsWith('.css'))
  for (const f of files) if (!existsSync(f)) throw new Error(`${page} references ${f}, which the build didn't write`)
  const sum = (fs) => fs.reduce((n, f) => n + gz(f), 0)
  return { js: sum(js), css: sum(css), files: files.length, jsFiles: js, cssFiles: css }
}

const rows = []
const over = []
const check = (what, actual, limitKb) => {
  const ok = kb(actual) <= limitKb
  rows.push({ what, 'gzip kB': kb(actual).toFixed(1), 'budget kB': limitKb, ok: ok ? 'yes' : 'OVER' })
  if (!ok) over.push(`${what}: ${kb(actual).toFixed(1)} kB > ${limitKb} kB`)
}

const firstLoads = {}
for (const [page, b] of Object.entries(budget.pages)) {
  const r = (firstLoads[page] = firstLoad(page))
  check(`${page} scripts`, r.js, b.js)
  check(`${page} styles`, r.css, b.css)
}

// A campaign's scene art and CSS load with the campaign (src/ui/sceneArt.ts,
// issue #146), so adding a campaign must not grow the play page's first
// download. For every src/ui/scenes/<id>.tsx: none of its sky colour pairs may
// appear in the play page's entry scripts, and none of its look selectors
// (<id>-paper / -edge / -dice) in its entry styles.
{
  const play = firstLoads['play/index.html']
  const js = play.jsFiles.map((f) => readFileSync(f, 'utf8')).join('\n')
  const css = play.cssFiles.map((f) => readFileSync(f, 'utf8')).join('\n')
  const scenesDir = new URL('../src/ui/scenes/', import.meta.url)
  const leaks = []
  for (const f of readdirSync(scenesDir).filter((n) => n.endsWith('.tsx'))) {
    const id = f.replace(/\.tsx$/, '')
    const src = readFileSync(new URL(f, scenesDir), 'utf8')
    for (const m of src.matchAll(/\[\s*'(#[0-9a-fA-F]{3,8})',\s*'(#[0-9a-fA-F]{3,8})'\s*\]/g)) {
      if (js.includes(`"${m[1]}","${m[2]}"`) || js.includes(`'${m[1]}','${m[2]}'`)) leaks.push(`${id}: sky ${m[1]}/${m[2]} is in the play entry scripts`)
    }
    for (const k of ['paper', 'edge', 'dice']) if (css.includes(`${id}-${k}`)) leaks.push(`${id}: [data-${k}='${id}-${k}'] is in the play entry styles`)
  }
  rows.push({ what: 'campaign art stays out of play first load', 'gzip kB': '-', 'budget kB': '-', ok: leaks.length ? 'LEAK' : 'yes' })
  over.push(...leaks.map((l) => `${l}; keep it in src/ui/scenes/${l.split(':')[0]}.tsx/.css (see src/ui/sceneArt.ts)`))
}

// Opening a campaign: its manifest and first month file.
const packsDir = join(dist, 'packs')
const manifestFile = (id) => {
  // In whichever of the play page's first-load scripts holds the pack list (a chunk it may share with other pages).
  const play = firstLoads['play/index.html'].jsFiles.map((f) => readFileSync(f, 'utf8')).join('\n')
  const m = play.match(new RegExp(`${id}:\`([0-9a-f]+\\.json)\``)) ?? play.match(new RegExp(`"?${id}"?:"([0-9a-f]+\\.json)"`))
  if (!m) throw new Error(`No manifest file name for ${id} in the play script`)
  return join(packsDir, id, m[1])
}
for (const id of budget.campaigns.ids) {
  const mf = manifestFile(id)
  const manifest = JSON.parse(readFileSync(mf, 'utf8'))
  const first = join(packsDir, id, manifest.months[0].file)
  check(`open ${id} (manifest + first month)`, gz(mf) + gz(first), budget.campaigns.openKb)
}

console.table(rows)
if (over.length) {
  console.error(`\nLoad budget exceeded:\n  ${over.join('\n  ')}\n\nIf the growth is intended, raise the budget in load-budget.json in the same PR and say why.`)
  process.exit(1)
}
console.log('Load budget: all within limits.')
