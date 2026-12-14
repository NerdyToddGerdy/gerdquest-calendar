// Owner's tool (ADR 0011, phase 1): put the game's built-in campaigns into the
// studio, so owners can read and edit them there.
//
//   npm run studio:seed -- [--stage dev|prod]
//
// Every bundled campaign but the tutorial (which stays in the game) becomes a
// draft only owners see. Safe to run again: unedited drafts are refreshed from
// the repo, edited ones are left alone (see lib/services/studio/seed.ts).
// Nothing reaches players: publishing from the studio is phase 2.
import { randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { ALL_PACKS } from '@questender/engine/content/allPacks';
import { studioRepository } from '../lib/services/studio/repository.js';
import { seedBuiltIns } from '../lib/services/studio/seed.js';
import { s3StudioStore } from '../lib/services/studio/store.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';

const { opt, rest } = cli();
const target = awsTarget(opt);
if (!target || rest().length) die('Usage: npm run studio:seed -- [--stage dev|prod]', 2);
const { stage, region, profile } = target;

const param = ssmReader(target);
const [table, bucket] = await Promise.all([param(params.studioTable(stage)), param(params.studioDraftsBucket(stage))]);
const repo = studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);
// The seed never writes images, so the assets bucket isn't needed.
const store = s3StudioStore(new S3Client({ region, profile }), bucket, '');

const packs = ALL_PACKS.filter((c) => !c.tutorial);
const lines = await seedBuiltIns(packs, { repo, store, now: () => new Date(), newId: () => randomBytes(16).toString('base64url') });
for (const l of lines) console.log(`${l.outcome.startsWith('kept') ? '•' : '✓'} ${l.id}: ${l.outcome}`);
console.log(`Built-in campaigns on ${stage}: ${lines.length}. Owners see them under "Built-in campaigns" on the creator page.`);
