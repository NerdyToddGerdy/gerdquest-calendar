// Owner's analytics report (#21): daily active players and event counts for the
// last N days, read straight from the analytics table with your own AWS login.
// Read-only (Query). The only other reader is the admin-only campaign totals
// route for the creator page (ADR 0012); there is no public dashboard.
//
//   aws sso login --profile gerdquest-dev
//   npm run analytics                      # from the repo root: dev, last 14 days
//   npm run analytics -- --days 30 --stage prod
//   npm run analytics -- --json            # the same report as JSON (for the Textual viewer)
//   npm run analytics:tui                  # the Textual viewer (tools/analytics-tui)
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { queryAll } from '../lib/shared/dynamo.js';
import { formatCampaignRows } from './campaign-report.js';
import { awsTarget, cli, die } from './cli.js';
import { formatHeroRows, type Roster } from './hero-report.js';
import { buildReport } from './report-data.js';

const { opt, flag } = cli();
const asJson = flag('json');
const days = Math.min(400, Math.max(1, Number(opt('days', '14')) || 14));
const target = awsTarget(opt) ?? die('--stage must be dev or prod', 2);
const { stage, region, profile } = target;

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile }));
const table = `gerdquest-${stage}-analytics`;

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const dates = Array.from({ length: days }, (_, i) => isoDay(new Date(Date.now() - i * 86_400_000))).reverse();

const perDay = new Map<string, Map<string, number>>();
for (const date of dates) {
  const { items } = await queryAll(doc, table, `DAY#${date}`);
  perDay.set(date, new Map(items.map((item) => [String(item.sk), Number(item.n)])));
}

// Heroes (#123): every hero of every bundled campaign, including ones never picked.
// The roster comes from the engine's catalog, read from source (the CDK package has no build link to it).
const enginePath = '../../../packages/engine/src/content/bundled.ts';
const { BUNDLED_CATALOG } = (await import(enginePath)) as { BUNDLED_CATALOG: { id: string; heroIds?: string[] }[] };
const roster: Roster[] = BUNDLED_CATALOG.filter((c) => c.heroIds?.length).map((c) => ({ campaign: c.id, heroes: c.heroIds! }));

const report = buildReport({ table, stage }, perDay, roster);

if (asJson) {
  console.log(JSON.stringify(report));
} else {
  console.log(`Analytics, ${table}, last ${days} days (UTC days)\n`);
  console.log('date        active  started  finished  pages  signed-in');
  for (const d of report.daily) {
    console.log(
      `${d.date}  ${String(d.active).padStart(6)}  ${String(d.started).padStart(7)}  ${String(d.finished).padStart(8)}  ${String(d.pages).padStart(5)}  ${String(d.signedIn).padStart(9)}`,
    );
  }

  console.log('\nTotals by counter:');
  for (const [k, n] of Object.entries(report.totals)) console.log(`  ${k.replace(/#/g, ' / ')}: ${n}`);
  if (!Object.keys(report.totals).length) console.log('  (nothing counted yet)');

  // A run can start inside the window and finish after it (or the other way round),
  // so the finish rate is a rough guide, not a per-run figure.
  console.log('\nCampaigns (started and finished over these days):');
  console.log(formatCampaignRows(report.campaigns).join('\n'));

  console.log("\nHeroes (picks over these days, and each hero's share of its campaign's picks):");
  console.log(formatHeroRows(report.heroes).join('\n'));
}
