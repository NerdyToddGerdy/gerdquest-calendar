// Admin's tool: archive a published campaign, or bring it back.
//
//   npm run pack:archive -- <campaignId> [--restore] [--stage dev|prod] [--json]
//
// Archiving stops offering it: a free campaign leaves the library and takes no
// new runs, but players who already have a run keep it; a paid one stays with
// whoever bought it. Nothing is deleted (catalog row, pack files and players'
// runs are kept), so --restore offers it again exactly as it was. Publishing a
// new version keeps it archived.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { setArchived } from '../lib/services/commerce/publish.js';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';

const { opt, flag, rest } = cli();
const restore = flag('restore');
const asJson = flag('json'); // one JSON line, for the admin viewer's Creators tab
const target = awsTarget(opt);
const [campaignId, ...extra] = rest();
if (!campaignId || extra.length || !target) die('Usage: npm run pack:archive -- <campaignId> [--restore] [--stage dev|prod]', 2);
const { stage, region, profile } = target;

const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), await ssmReader(target)(params.commerceTable(stage)));
if (!(await setArchived(repo, campaignId, !restore))) die(`✗ ${campaignId} isn't published on ${stage}`);
if (asJson) console.log(JSON.stringify({ ok: true, campaignId, archived: !restore, stage }));
else console.log(restore ? `✓ ${campaignId} is offered again on ${stage}` : `✓ Archived ${campaignId} on ${stage}: no longer offered; players who have it keep it`);
