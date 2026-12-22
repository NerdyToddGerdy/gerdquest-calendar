// Owner's tool (ADR 0011): give the game's built-in campaigns to an account.
//
//   npm run studio:adopt -- --owner <email> [--stage dev|prod] [--apply]
//
// Every built-in draft ("The game" in the studio) becomes the account's. One
// already in the stage's catalog (published as a pack, like the other
// campaigns) is recorded as published, or taken down if the catalog archived
// it; an edited draft stays a draft, with the live version recorded. Each one's
// owner is announced (CampaignOwnerSet), so its numbers show in the account's
// Monitoring. Without --apply it only lists what it would do. Safe to run again.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { adoptBuiltIns } from '../lib/services/studio/adopt.js';
import { busAnnouncer } from '../lib/services/studio/announce.js';
import { studioRepository } from '../lib/services/studio/repository.js';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { userByEmail } from './cognito-user.js';
import { publishedList } from './published-data.js';

const { opt, flag } = cli();
const apply = flag('apply');
const email = opt('owner')?.trim().toLowerCase();
const target = awsTarget(opt) ?? die('--stage must be dev or prod', 2);
if (!email) die('Usage: npm run studio:adopt -- --owner <email> [--stage dev|prod] [--apply]', 2);
const { stage, region, profile } = target;
const param = ssmReader(target);
const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile }));
const [studioTable, commerceTable, busName] = await Promise.all([param(params.studioTable(stage)), param(params.commerceTable(stage)), param(params.eventBusName(stage))]);
const user = await userByEmail(target, email!);
const catalog = new Map(publishedList(await commerceRepository(doc, commerceTable).listCatalog()).map((p) => [p.campaignId, { archived: !!p.archived, free: p.free, updated: p.updated }]));

const lines = await adoptBuiltIns({
  repo: studioRepository(doc, studioTable),
  owner: { sub: user.sub, email: email! },
  catalog,
  announceOwner: busAnnouncer(new EventBridgeClient({ region, profile }), busName),
  apply,
});
for (const l of lines) {
  const status = l.from === l.to ? l.from : `${l.from} → ${l.to}`;
  console.log(`${apply ? '✓' : '·'} ${l.campaignId}  "${l.title}"  ${status}  ${l.adopted ? `the game → ${email}` : `already ${email}'s`}${l.inCatalog ? '' : '  (bundled with the game, not in the catalog)'}`);
}
console.log(`${lines.length} built-in campaign${lines.length === 1 ? '' : 's'} on ${stage}${apply ? '' : ' (dry run: add --apply)'}`);
