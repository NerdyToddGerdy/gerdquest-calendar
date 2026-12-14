// Publishing a checked campaign pack to the commerce service's private bucket
// and catalog (#3). Shared by `npm run pack:upload` (a pack file) and
// `npm run studio:publish` (an approved studio draft). Runs with the owner's
// own AWS sign-in.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { checkPack, layoutOf, layoutProblems } from '@questender/engine/content/packTools';
import { packVersion } from '@questender/engine/packVersion';
import type { Campaign } from '@questender/engine/types';
import { packKey } from '../lib/services/commerce/packStore.js';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';
import { die, ssmReader, type AwsTarget } from './cli.js';

/** Checks a whole pack exactly as the app would; exits with the problems if it fails. */
export async function checkWholePack(data: unknown): Promise<Campaign> {
  if ((data as { format?: unknown }).format) {
    die('✗ Upload the whole pack (one JSON file), not a monthly manifest: the server releases pages itself.');
  }
  try {
    const { campaign } = await checkPack(data, () => Promise.reject(new Error('a whole pack has no month files')));
    return campaign;
  } catch (e) {
    die(`✗ ${(e as Error).message}`);
  }
}

/**
 * 1. If the campaign is already published, checks the update keeps every page
 *    in place, so players' saved runs keep working.
 * 2. Writes it to packs/<id>/<version>.json, then points the catalog at it.
 */
/** `log` takes the progress lines (stderr when a caller prints JSON on stdout). */
export async function publishPack(c: Campaign, target: AwsTarget, free: boolean, log: (line: string) => void = console.log): Promise<string> {
  const { stage, region, profile } = target;
  const version = packVersion(c);
  log(`✓ ${c.id}: "${c.title}", ${c.pages.length} pages, version ${version}`);

  const param = ssmReader(target);
  const [bucket, table] = await Promise.all([param(params.commercePackBucket(stage)), param(params.commerceTable(stage))]);
  const s3 = new S3Client({ region, profile });
  const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);

  const current = await repo.getCatalog(c.id);
  if (current && current.version !== version) {
    const old = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: packKey(c.id, current.version) }));
    const problems = layoutProblems(layoutOf(JSON.parse(await old.Body!.transformToString('utf8'))), layoutOf(c));
    if (problems.length) {
      die(`✗ This update would break saved runs of version ${current.version}:\n  ${problems.join('\n  ')}`);
    }
    log(`✓ Keeps every page of version ${current.version} in place`);
  }

  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: packKey(c.id, version), Body: JSON.stringify(c), ContentType: 'application/json' }));
  const { pages: _p, content: _c, calendar: _k, legacy: _l, ...entry } = c;
  // Publishing a new version doesn't bring an archived campaign back: `pack:archive -- <id> --restore` does.
  await repo.putCatalog({ campaignId: c.id, version, free, entry, updated: Date.now(), ...(current?.archived ? { archived: current.archived } : {}) });
  if (current?.archived) log(`• ${c.id} is archived; it stays so (npm run pack:archive -- ${c.id} --restore to offer it again)`);
  log(`✓ Published ${c.id}@${version} to ${stage}${free ? ' (free for everyone)' : ' (owners only; grant with npm run pack:grant)'}`);
  return version;
}
