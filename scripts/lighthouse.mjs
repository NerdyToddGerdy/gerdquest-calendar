// Mobile page-speed check (CI): serves the built site locally, runs Lighthouse
// (mobile preset, simulated throttling) three times per page, and fails if the
// median performance score is under the minimum in load-budget.json.
//
//   node scripts/lighthouse.mjs [dist]
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import * as chromeLauncher from 'chrome-launcher'
import lighthouse from 'lighthouse'

const dist = resolve(process.argv[2] ?? 'dist')
const { lighthouse: cfg } = JSON.parse(readFileSync(new URL('../load-budget.json', import.meta.url), 'utf8'))
const PORT = 4788
const base = `http://127.0.0.1:${PORT}/gerdquest-calendar/`

// The same static server the e2e tests use (serves dist under /gerdquest-calendar/).
const server = spawn(process.execPath, ['tests/e2e/serve.mjs', dist, String(PORT)], { stdio: 'ignore' })
const stop = () => server.kill()
process.on('exit', stop)
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(base)).ok) break
  } catch {}
  await new Promise((r) => setTimeout(r, 100))
}

const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new', '--no-sandbox'] })
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const failures = []
const rows = []
try {
  for (const [page, min] of Object.entries(cfg.pages)) {
    const scores = []
    const metrics = []
    for (let i = 0; i < cfg.runs; i++) {
      const r = await lighthouse(base + page, { port: chrome.port, onlyCategories: ['performance'], output: 'json', logLevel: 'error' })
      const lhr = r.lhr
      if (lhr.runtimeError) throw new Error(`${page}: ${lhr.runtimeError.message}`)
      scores.push(Math.round(lhr.categories.performance.score * 100))
      metrics.push({ fcp: lhr.audits['first-contentful-paint'].numericValue, lcp: lhr.audits['largest-contentful-paint'].numericValue, tbt: lhr.audits['total-blocking-time'].numericValue })
    }
    const score = median(scores)
    const m = (k) => (median(metrics.map((x) => x[k])) / 1000).toFixed(2)
    rows.push({ page: page || '(landing)', scores: scores.join(' / '), median: score, min, 'FCP s': m('fcp'), 'LCP s': m('lcp'), 'TBT ms': (median(metrics.map((x) => x.tbt))).toFixed(0) })
    if (score < min) failures.push(`${page || '(landing)'}: median mobile performance ${score} < ${min}`)
  }
} finally {
  await chrome.kill()
  stop()
}
console.table(rows)
if (failures.length) {
  console.error(`\nPage speed below the minimum:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log('Page speed: all pages at or above the minimum.')
