// Owner's tool (ADR 0007): publish an approved studio draft as a campaign.
//
//   npm run studio:publish -- <draftId> [--free] [--stage dev|prod]
//
// Reads the draft from the studio's private bucket, refuses one that isn't
// approved (or was saved again since), or one with AI-generated art (or no
// answer about it) without --free; checks it exactly as the app would,
// then publishes it like `npm run pack:upload`. Its page images are already on
// the studio's image host.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { draftIdSchema, paidPublishProblem } from '@gerdquest/api-types/studio';
import { studioRepository } from '../lib/services/studio/repository.js';
import { draftKey } from '../lib/services/studio/store.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { checkWholePack, publishPack } from './publish-pack.js';

const { opt, flag, rest } = cli();
const free = flag('free');
const target = awsTarget(opt);
const [id, ...extra] = rest();
if (!id || !draftIdSchema.safeParse(id).success || extra.length || !target) die('Usage: npm run studio:publish -- <draftId> [--free] [--stage dev|prod]', 2);
const { stage, region, profile } = target;

const param = ssmReader(target);
const [table, bucket] = await Promise.all([param(params.studioTable(stage)), param(params.studioDraftsBucket(stage))]);
const repo = studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);
const draft = await repo.get(id);
if (!draft) die(`✗ No draft ${id} on ${stage}`);
if (draft.status !== 'approved') die(`✗ "${draft.title}" is ${draft.status}; approve it in the studio first`);
// AI-generated art isn't sold at this time: such a campaign is published free or not at all.
const paidProblem = free ? null : paidPublishProblem(draft.rights);
if (paidProblem) die(`✗ "${draft.title}" can't be published as paid: ${paidProblem}. Add --free to publish it free for everyone.`);

const out = await new S3Client({ region, profile }).send(new GetObjectCommand({ Bucket: bucket, Key: draftKey(id) }));
const c = await checkWholePack(JSON.parse(await out.Body!.transformToString('utf8')));
console.log(`✓ Draft ${id} (revision ${draft.revision}), approved`);
await publishPack(c, target, free);
