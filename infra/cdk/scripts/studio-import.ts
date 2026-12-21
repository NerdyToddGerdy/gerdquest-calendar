// Owner's tool (ADR 0011, decision 4): put campaigns written as pack JSON files
// into the studio as drafts of your own, so they're edited, play-tested,
// reviewed and published in the creator like any other (and never live in the repo).
//
//   npm run studio:import -- <pack.json>... --owner <email> [--stage dev|prod] [--replace]
//   npm run studio:import -- <pack.json>... --check
//
// --check only runs the creator's checks on the files, with no AWS calls.
// --replace overwrites your existing draft of the same campaign, if it's still a draft.
// Publishing stays the owner's step on the creator page (ADR 0012).
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { ALL_PACKS } from '@questender/engine/content/allPacks';
import { packProblems } from '../lib/services/studio/checks.js';
import { importDraft } from '../lib/services/studio/import.js';
import { studioRepository } from '../lib/services/studio/repository.js';
import { s3StudioStore } from '../lib/services/studio/store.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { userByEmail } from './cognito-user.js';

const usage = 'Usage: npm run studio:import -- <pack.json>... (--owner <email> [--stage dev|prod] [--replace] | --check)';
const { opt, flag, rest } = cli();
const check = flag('check');
const replace = flag('replace');
const email = opt('owner');
const target = awsTarget(opt);
const files = rest();
if (!files.length || !target || (!check && !email) || (check && (email || replace))) die(usage, 2);

const read = (f: string): Record<string, unknown> => {
  try {
    return JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>;
  } catch (e) {
    return die(`✗ ${f}: ${(e as Error).message}`);
  }
};
const show = (problems: string[]) => {
  for (const p of problems.slice(0, 40)) console.log(`    ${p}`);
  if (problems.length > 40) console.log(`    … and ${problems.length - 40} more`);
};
const shipped = new Set(ALL_PACKS.map((p) => p.id));

if (check) {
  let bad = 0;
  for (const f of files) {
    const pack = read(f);
    const problems = await packProblems(pack, () => Promise.resolve(false));
    if (shipped.has(String(pack.id))) problems.unshift(`(pack): ${String(pack.id)} ships with the game`);
    console.log(`${problems.length ? '✗' : '✓'} ${f}: ${String(pack.id)}, ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
    show(problems);
    if (problems.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}

const { stage, region, profile } = target;
const user = await userByEmail(target, email!);
const param = ssmReader(target);
const [table, bucket] = await Promise.all([param(params.studioTable(stage)), param(params.studioDraftsBucket(stage))]);
const repo = studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), table);
const store = s3StudioStore(new S3Client({ region, profile }), bucket, '');
let refused = 0;
for (const f of files) {
  const line = await importDraft(read(f), { repo, store, owner: { sub: user.sub, email: email! }, shipped, replace, now: () => new Date(), newId: () => randomBytes(16).toString('base64url') });
  if (line.outcome === 'refused') {
    refused++;
    console.log(`✗ ${f}: ${line.reason}`);
    continue;
  }
  console.log(`✓ ${line.campaignId}: ${line.outcome} as draft ${line.draftId} on ${stage}${line.problems.length ? `, ${line.problems.length} problems to fix in the creator` : ''}`);
  show(line.problems);
}
console.log(`Open the creator page on ${stage} (/create/) to edit, play-test and send them for review.`);
process.exit(refused ? 1 : 0);
