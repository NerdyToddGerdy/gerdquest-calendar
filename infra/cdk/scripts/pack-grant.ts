// Owner's tool (#3, step 2): let a player play a published campaign, before
// Stripe exists (testing, gifts). Step 3's checkout will grant the same way.
//
//   npm run pack:grant -- <campaignId> --email <player's email> [--stage dev|prod]
//   npm run pack:grant -- <campaignId> --sub <cognito sub> [--stage dev|prod]
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { userByEmail } from './cognito-user.js';

const { opt, rest } = cli();
const target = awsTarget(opt);
const email = opt('email');
let sub = opt('sub');
const [campaignId, ...extra] = rest();
if (!campaignId || extra.length || !email === !sub || !target) die('Usage: npm run pack:grant -- <campaignId> (--email <email> | --sub <sub>) [--stage dev|prod]', 2);
const { stage, region, profile } = target;
const param = ssmReader(target);

if (email) sub = (await userByEmail(target, email)).sub;

const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), await param(params.commerceTable(stage)));
if (!(await repo.getCatalog(campaignId))) {
  die(`✗ ${campaignId} isn't published on ${stage} (npm run pack:upload first)`);
}
await repo.grant(sub!, campaignId, 'grant');
console.log(`✓ Granted ${campaignId} on ${stage}`);
