// Admin's tool: the campaigns published on a stage (the commerce catalog),
// archived ones included. Read-only. The admin viewer's Creators tab reads --json.
//
//   npm run pack:list -- [--stage dev|prod] [--json]
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { publishedList } from './published-data.js';

const { opt, flag } = cli();
const asJson = flag('json');
const target = awsTarget(opt) ?? die('--stage must be dev or prod', 2);
const { stage, region, profile } = target;
const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), await ssmReader(target)(params.commerceTable(stage)));
const published = publishedList(await repo.listCatalog());

if (asJson) console.log(JSON.stringify({ stage, published }));
else {
  console.log(`Published on ${stage}: ${published.length}`);
  for (const p of published) console.log(`  ${p.campaignId}  "${p.title}"  ${p.free ? 'free' : 'paid'}  v${p.version}  updated ${p.updated.slice(0, 10)}${p.archived ? `  ARCHIVED ${p.archived.slice(0, 10)}` : ''}`);
}
