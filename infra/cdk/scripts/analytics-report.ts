// Owner's analytics report (#21): daily active players and event counts for the
// last N days, read straight from the analytics table with your own AWS login.
// Read-only (Query), and there is deliberately no public dashboard endpoint.
//
//   aws sso login --profile gerdquest-dev
//   npm run analytics                      # from the repo root: dev, last 14 days
//   npm run analytics -- --days 30 --stage prod
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { campaignRows, formatCampaignRows } from './campaign-report.js';
import { formatHeroRows, heroRows, type Roster } from './hero-report.js';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const days = Math.min(400, Math.max(1, Number(arg('days', '14')) || 14));
const stage = arg('stage', 'dev');
if (stage !== 'dev' && stage !== 'prod') throw new Error('--stage must be dev or prod');
const profile = arg('profile', process.env.AWS_PROFILE ?? 'gerdquest-dev');
const region = process.env.AWS_REGION ?? 'us-east-1';

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile }));
const table = `gerdquest-${stage}-analytics`;

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const dates = Array.from({ length: days }, (_, i) => isoDay(new Date(Date.now() - i * 86_400_000))).reverse();

const perDay = new Map<string, Map<string, number>>();
for (const date of dates) {
  const counts = new Map<string, number>();
  let key: Record<string, unknown> | undefined;
  do {
    const r = await doc.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': `DAY#${date}` },
        ExclusiveStartKey: key,
      }),
    );
    for (const item of r.Items ?? []) counts.set(String(item.sk), Number(item.n));
    key = r.LastEvaluatedKey;
  } while (key);
  perDay.set(date, counts);
}

const sum = (prefix: string, c: Map<string, number>) => [...c].filter(([k]) => k.startsWith(prefix)).reduce((a, [, n]) => a + n, 0);

console.log(`Analytics, ${table}, last ${days} days (UTC days)\n`);
console.log('date        active  started  finished  pages  signed-in');
for (const date of dates) {
  const c = perDay.get(date)!;
  console.log(
    `${date}  ${String(sum('visit#', c)).padStart(6)}  ${String(sum('campaign_started#', c)).padStart(7)}  ${String(sum('campaign_finished#', c)).padStart(8)}  ${String(sum('page_completed#', c)).padStart(5)}  ${String(sum('signed_in#', c)).padStart(9)}`,
  );
}

const total = new Map<string, number>();
for (const c of perDay.values()) for (const [k, n] of c) total.set(k, (total.get(k) ?? 0) + n);
console.log('\nTotals by counter:');
for (const [k, n] of [...total].sort(([a], [b]) => a.localeCompare(b))) console.log(`  ${k.replace(/#/g, ' / ')}: ${n}`);
if (!total.size) console.log('  (nothing counted yet)');

// Campaigns: starts and finishes over these days. A run can start inside the window and finish
// after it (or the other way round), so the rate is a rough guide, not a per-run figure.
console.log('\nCampaigns (started and finished over these days):');
console.log(formatCampaignRows(campaignRows(total)).join('\n'));

// Heroes (#123): every hero of every bundled campaign, including ones never picked.
// The roster comes from the engine's catalog, read from source (the CDK package has no build link to it).
const enginePath = '../../../packages/engine/src/content/bundled.ts';
const { BUNDLED_CATALOG } = (await import(enginePath)) as { BUNDLED_CATALOG: { id: string; heroIds?: string[] }[] };
const roster: Roster[] = BUNDLED_CATALOG.filter((c) => c.heroIds?.length).map((c) => ({ campaign: c.id, heroes: c.heroIds! }));
console.log("\nHeroes (picks over these days, and each hero's share of its campaign's picks):");
console.log(formatHeroRows(heroRows(total, roster)).join('\n'));
