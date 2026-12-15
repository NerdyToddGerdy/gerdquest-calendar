// Owner's feedback inbox: mark a message viewed, then completed (or back to
// new). The status lives on the message's own row; the feedback endpoint only
// ever writes new rows, so it never touches it. The message still expires
// with its row after 90 days.
//
//   aws sso login --profile gerdquest-dev
//   npm run feedback:mark -- --pk MSG#2026-12-15 --sk <sk> --status viewed
//   npm run feedback:mark -- --stage prod --pk ... --sk ... --status completed --json
//   npm run feedback:mark -- --pk ... --sk ... --status new      # clears it
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { awsTarget, cli, die } from './cli.js';
import { FEEDBACK_STATUSES, isFeedbackStatus, statusUpdate } from './feedback-format.js';

const { opt, flag } = cli();
const asJson = flag('json');
const pk = opt('pk');
const sk = opt('sk');
const status = opt('status');
const target = awsTarget(opt);
if (!pk?.startsWith('MSG#') || !sk || !isFeedbackStatus(status) || !target)
  die(`Usage: npm run feedback:mark -- --pk MSG#<date> --sk <sk> --status ${FEEDBACK_STATUSES.join('|')} [--stage dev|prod]`, 2);
const { stage, region, profile } = target;

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile }));
const TableName = `gerdquest-${stage}-feedback`;
const at = new Date().toISOString();
try {
  await doc.send(new UpdateCommand({ TableName, Key: { pk, sk }, ...statusUpdate(status, at) }));
} catch (e) {
  if (e instanceof ConditionalCheckFailedException) die(`✗ No such message on ${stage} (it may have expired)`);
  throw e;
}
if (asJson) console.log(JSON.stringify({ ok: true, stage, pk, sk, status, statusAt: status === 'new' ? null : at }));
else console.log(`✓ Marked ${status} on ${stage}`);
