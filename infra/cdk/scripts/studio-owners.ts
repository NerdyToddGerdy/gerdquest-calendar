// Admin's tool, run once per stage after 0.75.0 deploys (ADR 0013): bring the
// studio and analytics up to date with what was published before the studio
// recorded publishes.
//
//   npm run studio:owners -- [--stage dev|prod] [--apply]
//
// For each studio draft whose campaign id is in the stage's commerce catalog:
// records the live version on the draft (`published`; an approved draft
// becomes published, or taken down if the catalog archived it; any other
// status is kept), and announces its owner (CampaignOwnerSet) so its creator
// sees its numbers. Built-ins are announced with no owner. Without --apply it
// only lists what it would do. Safe to run again.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { busAnnouncer } from '../lib/services/studio/announce.js';
import { BUILT_IN_OWNER, studioRepository } from '../lib/services/studio/repository.js';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { publishedList } from './published-data.js';

const { opt, flag } = cli();
const apply = flag('apply');
const target = awsTarget(opt) ?? die('--stage must be dev or prod', 2);
const { stage, region, profile } = target;
const param = ssmReader(target);
const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile }));
const [studioTable, commerceTable, busName] = await Promise.all([param(params.studioTable(stage)), param(params.commerceTable(stage)), param(params.eventBusName(stage))]);
const studio = studioRepository(doc, studioTable);
const catalog = new Map(publishedList(await commerceRepository(doc, commerceTable).listCatalog()).map((p) => [p.campaignId, p]));
const announce = busAnnouncer(new EventBridgeClient({ region, profile }), busName);

let n = 0;
for (const d of await studio.list()) {
  const id = d.campaignId ?? d.builtIn;
  const live = id ? catalog.get(id) : undefined;
  if (!id || !live) continue;
  n++;
  const to = d.status === 'approved' || d.status === 'published' || d.status === 'taken_down' ? (live.archived ? 'taken_down' : 'published') : d.status;
  console.log(`${apply ? '✓' : '·'} ${id}  "${d.title}"  ${d.status} → ${to}  owner ${d.owner === BUILT_IN_OWNER ? '(the game)' : (d.ownerEmail ?? d.owner)}`);
  if (!apply) continue;
  await studio.setStatus(d.id, [d.status], to, d.updated, undefined, undefined, d.published ?? { campaignId: id, at: live.updated, free: live.free });
  await announce({ campaignId: id, owner: d.owner === BUILT_IN_OWNER ? null : d.owner });
}
console.log(`${n} published campaign${n === 1 ? '' : 's'} on ${stage}${apply ? '' : ' (dry run: add --apply)'}`);
