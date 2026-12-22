// Admin's tool: give campaigns published before Bookshop covers existed their
// first page's picture as a cover (a campaign with no pictures keeps its drawn
// scene). Lists what it would change; --apply changes it.
//
//   npm run pack:covers -- [--stage dev|prod] [--apply]
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { s3PackStore } from '../lib/services/commerce/packStore.js';
import { backfillCovers } from '../lib/services/commerce/publish.js';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';

const { opt, flag, rest } = cli();
const apply = flag('apply');
const target = awsTarget(opt);
if (rest().length || !target) die('Usage: npm run pack:covers -- [--stage dev|prod] [--apply]', 2);
const { stage, region, profile } = target;
const param = ssmReader(target);
const [bucket, table] = await Promise.all([param(params.commercePackBucket(stage)), param(params.commerceTable(stage))]);
const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);
const changed = await backfillCovers({ repo, packs: s3PackStore(new S3Client({ region, profile }), bucket) }, apply);
for (const c of changed) console.log(`${apply ? '✓' : '·'} ${c.campaignId}: ${c.cover.key} ("${c.cover.alt}")`);
console.log(changed.length ? (apply ? `✓ ${changed.length} cover(s) set on ${stage}` : `${changed.length} campaign(s) on ${stage} would get their first page's picture: run again with --apply`) : `Nothing to do on ${stage}`);
