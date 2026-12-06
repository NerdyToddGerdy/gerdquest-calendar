// Check a campaign pack before it's published (issue #3).
//
//   npm run pack:check -- <pack.json | manifest.json> [--previous <old pack.json | old manifest.json>]
//
// Validates a whole pack, or a monthly manifest and every month file it lists
// (read from the manifest's folder), exactly as the app will when it loads it.
// With --previous, also checks that the new version keeps every existing page
// at the same index and date, so players' saves keep working.
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { runnerImport } from 'vite'

const args = process.argv.slice(2)
const at = args.indexOf('--previous')
const previous = at >= 0 ? args.splice(at, 2)[1] : undefined
const [entry] = args
if (!entry || args.length > 1 || (at >= 0 && !previous)) {
  console.error('Usage: npm run pack:check -- <pack.json | manifest.json> [--previous <old pack or manifest>]')
  process.exit(2)
}

const { module: tools } = await runnerImport('./packages/engine/src/content/packTools.ts', { configFile: false, logLevel: 'silent' })
const { checkPack, layoutOf, layoutProblems, PACK_FORMAT } = tools
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'))

try {
  const dir = dirname(resolve(entry))
  const { campaign, layout, files } = await checkPack(await readJson(entry), (file) => readJson(resolve(dir, file)))
  console.log(`✓ ${campaign.id}: "${campaign.title}", ${campaign.pages.length} pages, ${campaign.rulesetId} rules, pack format ${campaign.packFormat ?? 1} (this app reads up to ${PACK_FORMAT})`)
  if (files.length) console.log(`  ${files.length} month files checked`)
  if (previous) {
    const problems = layoutProblems(layoutOf(await readJson(previous)), layout)
    if (problems.length) {
      console.error(`✗ This version would break saves made with ${previous}:\n  ${problems.join('\n  ')}`)
      process.exit(1)
    }
    console.log(`✓ Keeps every page of ${previous} in place`)
  }
} catch (e) {
  console.error(`✗ ${e instanceof Error ? e.message : String(e)}`)
  if (e?.problems && e.name === 'PackTooNewError') console.error(`  ${e.problems.join('\n  ')}`)
  process.exit(1)
}
