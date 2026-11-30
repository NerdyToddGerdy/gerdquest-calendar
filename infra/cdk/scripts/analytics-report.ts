// Owner's analytics report (#21): daily active players and event counts for the
// last N days, read straight from the analytics table with your own AWS login.
// Read-only (Query), and there is deliberately no public dashboard endpoint.
//
//   aws sso login --profile gerdquest-dev
//   npm run analytics                      # from the repo root: dev, last 14 days
//   npm run analytics -- --days 30 --stage prod
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';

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
console.log('date        active  started  pages  signed-in');
for (const date of dates) {
  const c = perDay.get(date)!;
  console.log(`${date}  ${String(sum('visit#', c)).padStart(6)}  ${String(sum('campaign_started#', c)).padStart(7)}  ${String(sum('page_completed#', c)).padStart(5)}  ${String(sum('signed_in#', c)).padStart(9)}`);
}

const total = new Map<string, number>();
for (const c of perDay.values()) for (const [k, n] of c) total.set(k, (total.get(k) ?? 0) + n);
console.log('\nTotals by counter:');
for (const [k, n] of [...total].sort(([a], [b]) => a.localeCompare(b))) console.log(`  ${k.replace(/#/g, ' / ')}: ${n}`);
if (!total.size) console.log('  (nothing counted yet)');
