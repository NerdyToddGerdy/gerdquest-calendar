// Publishing a checked campaign pack to the commerce service's private bucket
// and catalog (#3), with the owner's own AWS sign-in. Shared by
// `npm run pack:upload` (a pack file) and `npm run studio:publish` (an
// approved studio draft). The checks and writes are the commerce service's
// own (lib/services/commerce/publish.ts), the same the creator page uses.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Campaign } from '@questender/engine/types';
import { s3PackStore } from '../lib/services/commerce/packStore.js';
import { checkWhole, publishCampaign, s3PackWriter } from '../lib/services/commerce/publish.js';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { die, ssmReader, type AwsTarget } from './cli.js';

/** Checks a whole pack exactly as the app would; exits with the problems if it fails. */
export async function checkWholePack(data: unknown): Promise<Campaign> {
  const out = await checkWhole(data);
  if (!out.ok) die(`✗ ${out.problems.join('\n  ')}`);
  return out.campaign;
}

/** `log` takes the progress lines (stderr when a caller prints JSON on stdout). */
export async function publishPack(c: Campaign, target: AwsTarget, free: boolean, log: (line: string) => void = console.log): Promise<string> {
  const { stage, region, profile } = target;
  log(`✓ ${c.id}: "${c.title}", ${c.pages.length} pages`);
  const param = ssmReader(target);
  const [bucket, table] = await Promise.all([param(params.commercePackBucket(stage)), param(params.commerceTable(stage))]);
  const s3 = new S3Client({ region, profile });
  const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);
  const out = await publishCampaign({ repo, packs: s3PackStore(s3, bucket), writer: s3PackWriter(s3, bucket) }, c, free);
  if (!out.ok) die(`✗ ${out.problems.join('\n  ')}`);
  if (out.previous && out.previous !== out.version) log(`✓ Keeps every page of version ${out.previous} in place`);
  if (out.archived) log(`• ${c.id} is archived; it stays so (npm run pack:archive -- ${c.id} --restore to offer it again)`);
  log(`✓ Published ${c.id}@${out.version} to ${stage}${free ? ' (free for everyone)' : ' (owners only; grant with npm run pack:grant)'}`);
  return out.version;
}
