// Owner's tool (#3, step 2): let a player play a published campaign, before
// Stripe exists (testing, gifts). Step 3's checkout will grant the same way.
//
//   npm run pack:grant -- <campaignId> --email <player's email> [--stage dev|prod]
//   npm run pack:grant -- <campaignId> --sub <cognito sub> [--stage dev|prod]
import { CognitoIdentityProviderClient, ListUsersCommand } from '@aws-sdk/client-cognito-identity-provider';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';

const argv = process.argv.slice(2);
const opt = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv.splice(i, 2)[1] : undefined;
};
const stage = opt('stage') ?? 'dev';
const profile = opt('profile') ?? process.env.AWS_PROFILE ?? 'gerdquest-dev';
const email = opt('email');
let sub = opt('sub');
const [campaignId] = argv;
if (!campaignId || argv.length > 1 || (!email === !sub) || (stage !== 'dev' && stage !== 'prod')) {
  console.error('Usage: npm run pack:grant -- <campaignId> (--email <email> | --sub <sub>) [--stage dev|prod]');
  process.exit(2);
}
const region = process.env.AWS_REGION ?? 'us-east-1';
const ssm = new SSMClient({ region, profile });
const param = async (name: string) => (await ssm.send(new GetParameterCommand({ Name: name }))).Parameter!.Value!;

if (email) {
  // The pool id is the last part of the issuer URL.
  const poolId = (await param(params.identityIssuer(stage as 'dev'))).split('/').pop()!;
  const quoted = email.replace(/["\\]/g, '');
  const out = await new CognitoIdentityProviderClient({ region, profile }).send(new ListUsersCommand({ UserPoolId: poolId, Filter: `email = "${quoted}"`, Limit: 2 }));
  const users = out.Users ?? [];
  if (users.length !== 1) {
    console.error(`✗ ${users.length} accounts have that email on ${stage}`);
    process.exit(1);
  }
  sub = users[0]!.Attributes?.find((a) => a.Name === 'sub')?.Value;
}

const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), await param(params.commerceTable(stage as 'dev')));
if (!(await repo.getCatalog(campaignId))) {
  console.error(`✗ ${campaignId} isn't published on ${stage} (npm run pack:upload first)`);
  process.exit(1);
}
await repo.grant(sub!, campaignId, 'grant');
console.log(`✓ Granted ${campaignId} on ${stage}`);
