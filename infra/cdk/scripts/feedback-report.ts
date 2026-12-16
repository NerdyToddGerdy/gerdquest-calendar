// Owner's feedback inbox: messages sent from Settings → Feedback over the last
// N days, read straight from the feedback table with your own AWS login.
// Read-only (Query); `npm run feedback:mark` sets a message's status. Messages are deleted by DynamoDB after 90 days, and are
// never to be shared outside the project (see the privacy page).
//
//   aws sso login --profile gerdquest-dev
//   npm run feedback                          # from the repo root: dev, last 14 days
//   npm run feedback -- --days 90 --stage prod
//   npm run feedback -- --kind problem        # only one kind: idea, problem or other
//   npm run feedback -- --hide-completed      # leave out messages marked completed
//   npm run feedback -- --json
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { feedbackCapKey, feedbackDayKey, FEEDBACK_DAILY_CAP } from '@gerdquest/api-types/feedback';
import { queryAll } from '../lib/shared/dynamo.js';
import { awsTarget, cli, die } from './cli.js';
import { formatFeedback, type FeedbackRow } from './feedback-format.js';

const { opt, flag } = cli();
const asJson = flag('json');
const days = Math.min(90, Math.max(1, Number(opt('days', '14')) || 14));
const kind = opt('kind');
const hideCompleted = flag('hide-completed');
const target = awsTarget(opt) ?? die('--stage must be dev or prod', 2);
const { stage, region, profile } = target;

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile }));
const table = `gerdquest-${stage}-feedback`;

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const dates = Array.from({ length: days }, (_, i) => isoDay(new Date(Date.now() - i * 86_400_000)));

const rows: FeedbackRow[] = [];
const capped: string[] = [];
for (const date of dates) {
  const { items } = await queryAll(doc, table, feedbackDayKey(date));
  rows.push(...(items as unknown as FeedbackRow[]));
  const { items: cap } = await queryAll(doc, table, feedbackCapKey(date));
  if (Number(cap[0]?.n ?? 0) >= FEEDBACK_DAILY_CAP) capped.push(date);
}

if (asJson) {
  console.log(JSON.stringify({ table, stage, days, capped, messages: rows }));
} else {
  console.log(`Feedback, ${table}, last ${days} days (UTC), ${rows.length} message${rows.length === 1 ? '' : 's'}\n`);
  for (const line of formatFeedback(rows, kind, hideCompleted)) console.log(line);
  if (capped.length) console.log(`Daily cap of ${FEEDBACK_DAILY_CAP} reached on ${capped.join(', ')}: later messages those days were refused (possible flood).`);
}
