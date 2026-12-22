// Admin's tool (ADR 0007): publish an approved studio draft as a campaign, to
// dev, prod or both.
//
//   npm run studio:publish -- <draftId> [--free] [--stage dev|prod] [--to dev|prod|both] [--json]
//
// --stage is where the draft is (whose creator page it was written on; default
// dev). --to is where it's published (default: the same stage). Publishing to
// the other stage copies the campaign's pictures to that stage's image host
// first, so the game there can show them.
//
// Reads the draft from the studio's private bucket, refuses one that isn't
// approved (or was saved again since), or one with AI-generated art (or no
// answer about it) without --free; checks it exactly as the app would, then
// publishes it like `npm run pack:upload`. A campaign that was archived stays
// archived (`npm run pack:archive -- <id> --restore` offers it again).
// Afterwards the draft is marked published in the studio (its creator sees
// it), and its owner is announced for creator-visible analytics (ADR 0013).
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { CopyObjectCommand, GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { draftIdSchema, imageKey, paidPublishProblem } from '@gerdquest/api-types/studio';
import { busAnnouncer } from '../lib/services/studio/announce.js';
import { packImages } from '../lib/services/studio/checks.js';
import { BUILT_IN_OWNER, studioRepository } from '../lib/services/studio/repository.js';
import { draftKey } from '../lib/services/studio/store.js';
import type { Stage } from '../lib/shared/config.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { checkWholePack, publishPack } from './publish-pack.js';

const { opt, flag, rest } = cli();
const free = flag('free');
const asJson = flag('json'); // one JSON line, for the admin viewer's Creators tab
const to = opt('to');
const target = awsTarget(opt);
const [id, ...extra] = rest();
const usage = 'Usage: npm run studio:publish -- <draftId> [--free] [--stage dev|prod] [--to dev|prod|both]';
if (!id || !draftIdSchema.safeParse(id).success || extra.length || !target) die(usage, 2);
if (to !== undefined && !['dev', 'prod', 'both'].includes(to)) die(usage, 2);
const { stage, region, profile } = target;
const stages: Stage[] = to === 'both' ? ['dev', 'prod'] : [(to as Stage | undefined) ?? stage];

const param = ssmReader(target);
const [table, bucket] = await Promise.all([param(params.studioTable(stage)), param(params.studioDraftsBucket(stage))]);
const repo = studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);
const draft = await repo.get(id);
if (!draft) die(`✗ No draft ${id} on ${stage}`);
if (draft.status !== 'approved') die(`✗ "${draft.title}" is ${draft.status}; approve it in the studio first`);
// A built-in campaign ships with the game until ADR 0011's phase 2 publishes it from the studio.
if (draft.builtIn) die(`✗ "${draft.title}" is a built-in campaign; it can't be published from the studio yet (ADR 0011, phase 2)`);
// AI-generated art isn't sold at this time: such a campaign is published free or not at all.
const paidProblem = free ? null : paidPublishProblem(draft.rights);
if (paidProblem) die(`✗ "${draft.title}" can't be published as paid: ${paidProblem}. Add --free to publish it free for everyone.`);

const s3 = new S3Client({ region, profile });
const raw = JSON.parse(await (await s3.send(new GetObjectCommand({ Bucket: bucket, Key: draftKey(draft) }))).Body!.transformToString('utf8')) as unknown;
const c = await checkWholePack(raw);
if (!asJson) console.log(`✓ Draft ${id} (revision ${draft.revision}) on ${stage}, approved`);

const exists = async (b: string, key: string) =>
  s3.send(new HeadObjectCommand({ Bucket: b, Key: key })).then(
    () => true,
    (e: { name?: string }) => (e.name === 'NotFound' || e.name === 'NoSuchKey' ? false : Promise.reject(e)),
  );

const published: { stage: Stage; version: string }[] = [];
for (const dest of stages) {
  if (dest !== stage) {
    // The game on `dest` shows pictures from its own stage's image host: copy any it doesn't have.
    const [from, into] = await Promise.all([param(params.studioAssetsBucket(stage)), param(params.studioAssetsBucket(dest))]);
    const keys = [...new Set(packImages(raw).map((i) => imageKey(i.hash)))];
    let copied = 0;
    for (const key of keys) {
      if (await exists(into, key)) continue;
      await s3.send(new CopyObjectCommand({ Bucket: into, Key: key, CopySource: `${from}/${key}`, MetadataDirective: 'COPY' }));
      copied++;
    }
    if (!asJson) console.log(`✓ Pictures on ${dest}: ${keys.length} (${copied} copied from ${stage})`);
  }
  published.push({ stage: dest, version: await publishPack(c, { ...target, stage: dest }, free, asJson ? console.error : console.log) });
}
// Recorded on the draft's own stage only: the studio there is where its creator looks.
if (stages.includes(stage)) {
  const record = { campaignId: c.id, at: new Date().toISOString(), free };
  await repo.setStatus(id, ['approved', 'published', 'taken_down'], 'published', record.at, undefined, undefined, record);
  await busAnnouncer(new EventBridgeClient({ region, profile }), await param(params.eventBusName(stage)))({ campaignId: c.id, owner: draft.owner === BUILT_IN_OWNER ? null : draft.owner });
  if (!asJson) console.log(`✓ Marked published in the studio on ${stage}`);
}
if (asJson) console.log(JSON.stringify({ ok: true, campaignId: c.id, draftId: id, from: stage, published }));
