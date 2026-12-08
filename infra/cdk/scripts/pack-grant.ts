// Owner's tool (#3, step 2): let a player play a published campaign, before
// Stripe exists (testing, gifts). Step 3's checkout will grant the same way.
//
//   npm run pack:grant -- <campaignId> --email <player's email> [--stage dev|prod]
//   npm run pack:grant -- <campaignId> --sub <cognito sub> [--stage dev|prod]
import { CognitoIdentityProviderClient, ListUsersCommand } from '@aws-sdk/client-cognito-identity-provider';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';

const { opt, rest } = cli();
const target = awsTarget(opt);
const email = opt('email');
let sub = opt('sub');
const [campaignId, ...extra] = rest();
if (!campaignId || extra.length || !email === !sub || !target) die('Usage: npm run pack:grant -- <campaignId> (--email <email> | --sub <sub>) [--stage dev|prod]', 2);
const { stage, region, profile } = target;
const param = ssmReader(target);

if (email) {
  // The pool id is the last part of the issuer URL.
  const poolId = (await param(params.identityIssuer(stage))).split('/').pop()!;
  const quoted = email.replace(/["\\]/g, '');
  const out = await new CognitoIdentityProviderClient({ region, profile }).send(new ListUsersCommand({ UserPoolId: poolId, Filter: `email = "${quoted}"`, Limit: 2 }));
  const users = out.Users ?? [];
  if (users.length !== 1) {
    die(`✗ ${users.length} accounts have that email on ${stage}`);
  }
  sub = users[0]!.Attributes?.find((a) => a.Name === 'sub')?.Value;
}

const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), await param(params.commerceTable(stage)));
if (!(await repo.getCatalog(campaignId))) {
  die(`✗ ${campaignId} isn't published on ${stage} (npm run pack:upload first)`);
}
await repo.grant(sub!, campaignId, 'grant');
console.log(`✓ Granted ${campaignId} on ${stage}`);
