// Owner's tool (#3, step 2): publish a campaign pack to the private bucket.
//
//   aws sso login --profile gerdquest-dev
//   npm run pack:upload -- <pack.json> [--free] [--stage dev|prod]
//
// 1. Checks the pack exactly as the app would (the same code as `pack:check`).
// 2. If the campaign is already published, checks the update keeps every page
//    in place, so players' saved runs keep working.
// 3. Writes it to packs/<id>/<version>.json in the private bucket, then points
//    the catalog at that version. Players get pages only through the commerce
//    API, by date; the file itself is never public.
//
// A paid pack never goes in the repo or the public site: keep the JSON outside
// this repository and pass its path here.
import { readFile } from 'node:fs/promises';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { checkPack, layoutOf, layoutProblems } from '@questender/engine/content/packTools';
import { packVersion } from '@questender/engine/packVersion';
import { packKey } from '../lib/services/commerce/packStore.js';
import { commerceRepository } from '../lib/services/commerce/repository.js';
import { params } from '../lib/shared/contracts.js';

const argv = process.argv.slice(2);
const flag = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv.splice(i, 1).length > 0 : false;
};
const opt = (name: string, fallback: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? (argv.splice(i, 2)[1] ?? fallback) : fallback;
};
const free = flag('free');
const stage = opt('stage', 'dev');
const profile = opt('profile', process.env.AWS_PROFILE ?? 'gerdquest-dev');
const [file] = argv;
if (!file || argv.length > 1 || (stage !== 'dev' && stage !== 'prod')) {
  console.error('Usage: npm run pack:upload -- <pack.json> [--free] [--stage dev|prod] [--profile <aws profile>]');
  process.exit(2);
}
const region = process.env.AWS_REGION ?? 'us-east-1';

const data: unknown = JSON.parse(await readFile(file, 'utf8'));
if ((data as { format?: unknown }).format) {
  console.error('✗ Upload the whole pack (one JSON file), not a monthly manifest: the server releases pages itself.');
  process.exit(1);
}
const { campaign: c } = await checkPack(data, () => Promise.reject(new Error('a whole pack has no month files')));
const version = packVersion(c);
console.log(`✓ ${c.id}: "${c.title}", ${c.pages.length} pages, version ${version}`);

const ssm = new SSMClient({ region, profile });
const param = async (name: string) => (await ssm.send(new GetParameterCommand({ Name: name }))).Parameter!.Value!;
const [bucket, table] = await Promise.all([param(params.commercePackBucket(stage as 'dev')), param(params.commerceTable(stage as 'dev'))]);
const s3 = new S3Client({ region, profile });
const repo = commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);

const current = await repo.getCatalog(c.id);
if (current && current.version !== version) {
  const old = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: packKey(c.id, current.version) }));
  const problems = layoutProblems(layoutOf(JSON.parse(await old.Body!.transformToString('utf8'))), layoutOf(c));
  if (problems.length) {
    console.error(`✗ This update would break saved runs of version ${current.version}:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`✓ Keeps every page of version ${current.version} in place`);
}

await s3.send(new PutObjectCommand({ Bucket: bucket, Key: packKey(c.id, version), Body: JSON.stringify(c), ContentType: 'application/json' }));
const { pages: _p, content: _c, calendar: _k, legacy: _l, ...entry } = c;
await repo.putCatalog({ campaignId: c.id, version, free, entry, updated: Date.now() });
console.log(`✓ Published ${c.id}@${version} to ${stage}${free ? ' (free for everyone)' : ' (owners only; grant with npm run pack:grant)'}`);
