// Opt-in balance simulation: `npm run sim` (see docs/balance/README in REPORT.md).
// Env: SIM_RUNS (default 200), SIM_CAMPAIGNS (comma list), SIM_PACKS (comma list of pack JSON files,
// e.g. a campaign written for the studio: simulated alone), SIM_OUT (raw JSON path),
//      SIM_REPORT (markdown path), SIM_BASELINE (earlier raw JSON for before/after).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { it } from 'vitest'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { listCampaigns, loadCampaigns, registerCampaign } from '@questender/engine/campaign'
import { KNOWN_IDS } from '@questender/engine/content'
import { parsePack } from '@questender/engine/packSchema'
import { simulate } from '../../packages/engine/src/sim/run'
import { renderSummary, summarize } from '../../packages/engine/src/sim/stats'
import type { Summary } from '../../packages/engine/src/sim/stats'

const RUNS = Number(process.env.SIM_RUNS ?? 200)
const only = process.env.SIM_CAMPAIGNS?.split(',')
// Pack files (studio campaigns that aren't in the repo) are checked as the game checks them, then simulated
// on their own, with only the shared base content beside them (as on a player's desk with none of the others).
const packFiles = (process.env.SIM_PACKS?.split(',') ?? []).filter(Boolean)
if (!packFiles.length) await loadCampaigns(BUNDLED_CATALOG.map((e) => e.id))
const packs = packFiles.map((f) => parsePack(JSON.parse(readFileSync(f, 'utf8')), KNOWN_IDS))
for (const c of packs) registerCampaign(c)
const ids = packs.length ? packs.map((c) => c.id) : listCampaigns().map((c) => c.id).filter((id) => !only || only.includes(id))

it('simulates the campaigns', { timeout: 3_600_000 }, () => {
  const summaries: Summary[] = []
  for (const id of ids) {
    const t = Date.now()
    const runs = Array.from({ length: RUNS }, (_, i) => simulate(id, 1000 + i))
    summaries.push(summarize(id, runs))
    console.log(`${id}: ${RUNS} runs in ${((Date.now() - t) / 1000).toFixed(1)}s`)
    if (process.env.SIM_OUT) {
      mkdirSync(dirname(process.env.SIM_OUT), { recursive: true })
      writeFileSync(process.env.SIM_OUT.replace(/\.json$/, `.${id}.runs.json`), JSON.stringify(runs))
    }
  }
  if (process.env.SIM_OUT) writeFileSync(process.env.SIM_OUT, JSON.stringify(summaries, null, 1))
  const before: Summary[] = process.env.SIM_BASELINE ? JSON.parse(readFileSync(process.env.SIM_BASELINE, 'utf8')) : []
  const md: string[] = []
  for (const sm of summaries) {
    const b = before.find((x) => x.campaignId === sm.campaignId)
    if (b) md.push(renderSummary(b, `${sm.campaignId}: before tuning`))
    md.push(renderSummary(sm, b ? `${sm.campaignId}: after tuning` : sm.campaignId))
  }
  const text = md.join('\n')
  if (process.env.SIM_REPORT) {
    mkdirSync(dirname(process.env.SIM_REPORT), { recursive: true })
    writeFileSync(process.env.SIM_REPORT, text)
  } else console.log(text)
})
