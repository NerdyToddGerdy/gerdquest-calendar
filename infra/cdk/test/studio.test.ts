import { createHash } from 'node:crypto';
import { CreateTableCommand, DeleteTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_PACKS } from '@questender/engine/content/allPacks';
import { MAX_DRAFTS_PER_CREATOR, MAX_IMAGE_BYTES } from '@gerdquest/api-types/studio';
import { groupsOf } from '../lib/services/studio/groups.js';
import { makeHandler } from '../lib/services/studio/handlers/api.js';
import { makeHandler as makeMerge } from '../lib/services/studio/handlers/merge.js';
import { studioRepository, type DraftRow, type StudioRepository } from '../lib/services/studio/repository.js';
import type { StudioStore } from '../lib/services/studio/store.js';
import { byType, synth } from './helpers.js';

// Studio service (ADR 0007): who may do what with drafts and images. The
// handler runs against in-memory stand-ins for its table and buckets.

/** A pack that passes every check: the tutorial's pages under a new id. */
const goodPack = () => ({ ...JSON.parse(JSON.stringify(ALL_PACKS.find((p) => p.id === 'tutorial'))), id: 'studio-one', title: 'Studio One', tutorial: undefined });

function memory() {
  const drafts = new Map<string, DraftRow>();
  const images = new Set<string>();
  const packs = new Map<string, Record<string, unknown>>();
  const put: string[] = [];
  const repo: StudioRepository = {
    list: async () => [...drafts.values()].map((d) => ({ ...d })),
    get: async (id) => (drafts.has(id) ? { ...drafts.get(id)! } : null),
    create: async (r) => void drafts.set(r.id, { ...r }),
    save: async (id, revision, f) => {
      const d = drafts.get(id);
      if (!d || d.revision !== revision) return false;
      Object.assign(d, f, { revision: revision + 1 });
      return { ...d };
    },
    setStatus: async (id, from, to, updated, note) => {
      const d = drafts.get(id);
      if (!d || !from.includes(d.status)) return false;
      Object.assign(d, { status: to, updated }, note !== undefined ? { note } : {});
      return true;
    },
    reassign: async (from, to) => {
      const mine = [...drafts.values()].filter((d) => d.owner === from);
      for (const d of mine) d.owner = to;
      return mine.length;
    },
    remove: async (id) => void drafts.delete(id),
    addImage: async (h) => (images.has(h) ? false : (images.add(h), true)),
    hasImage: async (h) => images.has(h),
  };
  const store: StudioStore = {
    getPack: async (id) => packs.get(id) ?? null,
    putPack: async (id, p) => void packs.set(id, JSON.parse(JSON.stringify(p))),
    deletePack: async (id) => void packs.delete(id),
    putImage: async (key) => void put.push(key),
  };
  let n = 0;
  const handler = makeHandler({ repo, store, now: () => new Date('2026-12-12T12:00:00Z'), newId: () => `draft${String(++n).padStart(17, '0')}` });
  const call = async (routeKey: string, o: { sub?: string | null; groups?: string; id?: string; hash?: string; body?: unknown } = {}) => {
    const sub = o.sub === undefined ? 'maker' : o.sub;
    const claims: Record<string, string> = sub ? { sub } : {};
    const groups = o.groups ?? '[creators]';
    if (groups) claims['cognito:groups'] = groups;
    const event = {
      routeKey,
      pathParameters: o.id || o.hash ? { ...(o.id ? { id: o.id } : {}), ...(o.hash ? { hash: o.hash } : {}) } : undefined,
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
      isBase64Encoded: false,
      requestContext: { authorizer: sub ? { jwt: { claims, scopes: [] } } : undefined },
    } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
    const res = (await handler(event)) as APIGatewayProxyStructuredResultV2;
    return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : undefined };
  };
  /** A new draft of `sub`, saved with `pack`; its id. */
  const draftWith = async (pack: unknown, sub = 'maker') => {
    const { body } = await call('POST /v1/drafts', { sub, body: { title: 'Draft' } });
    await call('PUT /v1/drafts/{id}', { sub, id: body.draft.id, body: { revision: 0, pack } });
    return body.draft.id as string;
  };
  return { drafts, images, packs, put, repo, call, draftWith };
}

/** A tiny WebP file (header only is all the server looks at) and its hash. */
function webp(extra = 0) {
  const b = Buffer.alloc(20 + extra);
  b.write('RIFF', 0, 'latin1');
  b.write('WEBP', 8, 'latin1');
  return { data: b.toString('base64'), hash: createHash('sha256').update(b).digest('hex') };
}

describe('groups from the token', () => {
  it('reads API Gateway\'s "[a b]" string and a real array', () => {
    const ev = (g: unknown) => ({ requestContext: { authorizer: { jwt: { claims: { 'cognito:groups': g } } } } }) as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
    expect(groupsOf(ev('[creators owners]'))).toEqual(['creators', 'owners']);
    expect(groupsOf(ev(['owners']))).toEqual(['owners']);
    expect(groupsOf(ev(undefined))).toEqual([]);
  });
});

describe('studio API: the door', () => {
  it('needs a signed-in creator (health aside)', async () => {
    const { call } = memory();
    expect((await call('GET /v1/health', { sub: null })).status).toBe(200);
    expect((await call('GET /v1/drafts', { sub: null })).status).toBe(401);
    expect((await call('GET /v1/drafts', { groups: '' })).status).toBe(403);
    expect((await call('GET /v1/drafts', { groups: '[players]' })).body.error).toBe('not_creator');
    expect((await call('GET /v1/drafts')).status).toBe(200);
    expect((await call('GET /v1/drafts', { groups: '[owners]' })).body.reviewer).toBe(true);
  });

  it('lets anyone delete what they have, invited or not', async () => {
    const { call, draftWith, drafts } = memory();
    await draftWith(goodPack());
    expect((await call('DELETE /v1/me', { groups: '' })).status).toBe(204);
    expect(drafts.size).toBe(0);
  });
});

describe('studio API: drafts', () => {
  it('saves a draft with its problems, and never fails on them', async () => {
    const { call } = memory();
    const created = await call('POST /v1/drafts', { body: { title: 'My campaign' } });
    expect(created.status).toBe(201);
    expect(created.body.draft).toMatchObject({ title: 'My campaign', status: 'draft', revision: 0 });
    expect(created.body.problemList.length).toBeGreaterThan(0);
    const id = created.body.draft.id;
    const saved = await call('PUT /v1/drafts/{id}', { id, body: { revision: 0, pack: goodPack() } });
    expect(saved.status).toBe(200);
    expect(saved.body.problemList).toEqual([]);
    expect(saved.body.draft).toMatchObject({ title: 'Studio One', revision: 1, problems: 0 });
    expect((await call('GET /v1/drafts/{id}', { id })).body.pack.id).toBe('studio-one');
  });

  it('refuses a save from an old revision (another tab)', async () => {
    const { call } = memory();
    const id = (await call('POST /v1/drafts', { body: { title: 'T' } })).body.draft.id;
    expect((await call('PUT /v1/drafts/{id}', { id, body: { revision: 0, pack: goodPack() } })).status).toBe(200);
    expect((await call('PUT /v1/drafts/{id}', { id, body: { revision: 0, pack: goodPack() } })).status).toBe(409);
  });

  it('keeps each creator to their own drafts', async () => {
    const { call, draftWith } = memory();
    const id = await draftWith(goodPack(), 'maker');
    for (const [route, body] of [['GET /v1/drafts/{id}'], ['PUT /v1/drafts/{id}', { revision: 1, pack: {} }], ['DELETE /v1/drafts/{id}'], ['POST /v1/drafts/{id}/submit']] as const) {
      expect((await call(route, { sub: 'other', id, body })).status, route).toBe(404);
    }
    expect((await call('GET /v1/drafts', { sub: 'other' })).body.drafts).toEqual([]);
  });

  it(`caps a creator at ${MAX_DRAFTS_PER_CREATOR} drafts`, async () => {
    const { call } = memory();
    for (let i = 0; i < MAX_DRAFTS_PER_CREATOR; i++) expect((await call('POST /v1/drafts', { body: { title: `D${i}` } })).status).toBe(201);
    expect((await call('POST /v1/drafts', { body: { title: 'one more' } })).body.error).toBe('too_many_drafts');
  });

  it('rejects a bad draft id', async () => {
    const { call } = memory();
    expect((await call('GET /v1/drafts/{id}', { id: '../x' })).status).toBe(400);
  });
});

describe('studio API: review', () => {
  it('submits only a draft with no problems', async () => {
    const { call, draftWith } = memory();
    const bad = await draftWith({ title: 'half done' });
    expect((await call('POST /v1/drafts/{id}/submit', { id: bad })).body.error).toBe('has_problems');
    const good = await draftWith(goodPack());
    expect((await call('POST /v1/drafts/{id}/submit', { id: good })).status).toBe(200);
    expect((await call('POST /v1/drafts/{id}/submit', { id: good })).body.error).toBe('wrong_status');
  });

  it('lets owners see submitted drafts, approve them or send them back, but never edit them', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    const owner = { sub: 'boss', groups: '[owners]' };
    // Not sent for review yet: invisible to the owner.
    expect((await call('GET /v1/drafts/{id}', { ...owner, id })).status).toBe(404);
    expect((await call('POST /v1/drafts/{id}/approve', { id })).body.error).toBe('not_owner');
    await call('POST /v1/drafts/{id}/submit', { id });
    expect((await call('GET /v1/drafts', owner)).body.drafts.map((d: { id: string; mine: boolean }) => [d.id, d.mine])).toEqual([[id, false]]);
    expect((await call('PUT /v1/drafts/{id}', { ...owner, id, body: { revision: 1, pack: {} } })).status).toBe(404);
    expect((await call('POST /v1/drafts/{id}/return', { ...owner, id, body: { note: 'Day 3 needs a picture.' } })).status).toBe(204);
    expect(drafts.get(id)).toMatchObject({ status: 'draft', note: 'Day 3 needs a picture.' });
    await call('POST /v1/drafts/{id}/submit', { id });
    expect((await call('POST /v1/drafts/{id}/approve', { ...owner, id })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('approved');
  });

  it('puts an approved draft back to draft when it is saved again', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    await call('POST /v1/drafts/{id}/submit', { id });
    await call('POST /v1/drafts/{id}/approve', { sub: 'boss', groups: '[owners]', id });
    await call('PUT /v1/drafts/{id}', { id, body: { revision: 1, pack: goodPack() } });
    expect(drafts.get(id)!.status).toBe('draft');
  });
});

describe('studio API: images', () => {
  it('stores a WebP under its hash, once', async () => {
    const { call, put } = memory();
    const img = webp();
    const first = await call('PUT /v1/images/{hash}', { hash: img.hash, body: { data: img.data } });
    expect(first.status).toBe(201);
    expect(first.body.key).toBe(`img/${img.hash}.webp`);
    expect((await call('PUT /v1/images/{hash}', { hash: img.hash, body: { data: img.data } })).body.created).toBe(false);
    expect(put).toEqual([`img/${img.hash}.webp`]);
  });

  it('refuses a wrong hash, a non-WebP file and one over the size limit', async () => {
    const { call, put } = memory();
    const img = webp();
    expect((await call('PUT /v1/images/{hash}', { hash: 'f'.repeat(64), body: { data: img.data } })).body.error).toBe('bad_image');
    const png = Buffer.from('\x89PNG\r\n\x1a\n0000000000000', 'latin1');
    expect((await call('PUT /v1/images/{hash}', { hash: createHash('sha256').update(png).digest('hex'), body: { data: png.toString('base64') } })).body.error).toBe('bad_image');
    const big = webp(MAX_IMAGE_BYTES);
    expect((await call('PUT /v1/images/{hash}', { hash: big.hash, body: { data: big.data } })).status).toBe(413);
    expect((await call('PUT /v1/images/{hash}', { hash: 'nope', body: { data: img.data } })).status).toBe(400);
    expect(put).toEqual([]);
  });

  it('counts a page image that was never uploaded as a problem', async () => {
    const { call, draftWith } = memory();
    const img = webp();
    const pack = { ...goodPack(), packFormat: 3 };
    pack.pages[0].image = { key: `img/${img.hash}.webp`, alt: 'A view' };
    const id = await draftWith(pack);
    const before = (await call('GET /v1/drafts/{id}', { id })).body.problemList;
    expect(before).toEqual([`pages.0.image: img/${img.hash}.webp hasn't been uploaded`]);
    await call('PUT /v1/images/{hash}', { hash: img.hash, body: { data: img.data } });
    expect((await call('GET /v1/drafts/{id}', { id })).body.problemList).toEqual([]);
  });
  it('counts a hero or foe picture that was never uploaded as a problem', async () => {
    const { call, draftWith } = memory();
    const img = webp();
    const key = `img/${img.hash}.webp`;
    const pack = { ...goodPack(), packFormat: 3 };
    const heroes = [...(pack.content?.heroes ?? [])];
    const enemies = [...(pack.content?.enemies ?? [])];
    heroes.push({
      id: 'studio-hero', name: 'Wren', title: 'Keeper', blurb: 'Keeps the light.', color: '#336699',
      traits: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, maxHp: 10, atk: 1, def: 10, dmgDie: 6, weapon: 'Stick', glint: 5, abilities: [], levels: {},
      image: { key, alt: 'Wren with a lantern' },
    });
    enemies.push({ id: 'studio-foe', name: 'Gnasher', text: 'All teeth.', ac: 10, toughness: 1, hits: 12, dmg: 2, image: { key, alt: 'A gnasher' } });
    pack.content = { ...pack.content, heroes, enemies };
    const id = await draftWith(pack);
    expect((await call('GET /v1/drafts/{id}', { id })).body.problemList).toEqual([
      `content.heroes.${heroes.length - 1}.image: ${key} hasn't been uploaded`,
      `content.enemies.${enemies.length - 1}.image: ${key} hasn't been uploaded`,
    ]);
    await call('PUT /v1/images/{hash}', { hash: img.hash, body: { data: img.data } });
    expect((await call('GET /v1/drafts/{id}', { id })).body.problemList).toEqual([]);
  });
});

describe('studio: merged accounts', () => {
  it('moves the drafts of the account that joined', async () => {
    const { draftWith, repo, drafts } = memory();
    await draftWith(goodPack(), 'google-acct');
    await makeMerge(repo)({ detail: { from: 'google-acct', to: 'email-acct' } } as never);
    expect([...drafts.values()].map((d) => d.owner)).toEqual(['email-acct']);
  });
});

const studio = (stage: string) => synth({ stage }).find((s) => s.stack.endsWith('-studio'))!;
const identity = (stage: string) => synth({ stage }).find((s) => s.stack.endsWith('-identity'))!;

describe.each(['dev', 'prod'])('studio stack (%s)', (stage) => {
  it('keeps both buckets private: no public access, SSL only, kept on delete', () => {
    const buckets = byType(studio(stage), 'AWS::S3::Bucket');
    expect(buckets).toHaveLength(2);
    for (const [, b] of buckets) {
      expect(b.Properties!.PublicAccessBlockConfiguration).toEqual({ BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true });
      expect(b.Properties!.WebsiteConfiguration).toBeUndefined();
      expect(b.DeletionPolicy).toBe('Retain');
    }
  });

  it('lets only CloudFront read images, and the function only add them', () => {
    const policies = byType(studio(stage), 'AWS::S3::BucketPolicy').flatMap(([, p]) => p.Properties!.PolicyDocument.Statement as { Effect: string; Principal?: { Service?: string }; Action: string | string[] }[]);
    const allows = policies.filter((s) => s.Effect === 'Allow');
    expect(allows).toHaveLength(1);
    expect(allows[0]!.Principal).toEqual({ Service: 'cloudfront.amazonaws.com' });
    expect(allows[0]!.Action).toBe('s3:GetObject');
    const iam = JSON.stringify(byType(studio(stage), 'AWS::IAM::Policy').map(([, p]) => p.Properties!.PolicyDocument));
    expect(iam).toContain('/img/*');
    expect(iam).toContain('/drafts/*');
  });

  it('serves images over HTTPS from the cheapest edge class', () => {
    const [[, d]] = byType(studio(stage), 'AWS::CloudFront::Distribution');
    expect(d.Properties!.DistributionConfig.PriceClass).toBe('PriceClass_100');
    expect(d.Properties!.DistributionConfig.DefaultCacheBehavior.ViewerProtocolPolicy).toBe('redirect-to-https');
  });

  it('puts every route but health behind the JWT authorizer', () => {
    const routes = byType(studio(stage), 'AWS::ApiGatewayV2::Route').map(([, r]) => r.Properties!);
    expect(routes.map((r) => r.RouteKey).sort()).toEqual([
      'DELETE /v1/drafts/{id}',
      'DELETE /v1/me',
      'GET /v1/drafts',
      'GET /v1/drafts/{id}',
      'GET /v1/health',
      'POST /v1/drafts',
      'POST /v1/drafts/{id}/approve',
      'POST /v1/drafts/{id}/return',
      'POST /v1/drafts/{id}/submit',
      'PUT /v1/drafts/{id}',
      'PUT /v1/images/{hash}',
    ]);
    for (const r of routes) expect(r.AuthorizationType ?? 'NONE', r.RouteKey).toBe(r.RouteKey === 'GET /v1/health' ? 'NONE' : 'JWT');
  });

  it('publishes its URLs, bucket and table through SSM', () => {
    const names = byType(studio(stage), 'AWS::SSM::Parameter').map(([, p]) => p.Properties!.Name);
    expect(names.sort()).toEqual([
      `/gerdquest/${stage}/studio/api-url`,
      `/gerdquest/${stage}/studio/assets-url`,
      `/gerdquest/${stage}/studio/drafts-bucket`,
      `/gerdquest/${stage}/studio/table`,
    ]);
  });

  it('has creators and owners groups in the user pool, and the creator page may sign in', () => {
    const groups = byType(identity(stage), 'AWS::Cognito::UserPoolGroup').map(([, g]) => g.Properties!.GroupName);
    expect(groups.sort()).toEqual(['creators', 'owners']);
    const [[, client]] = byType(identity(stage), 'AWS::Cognito::UserPoolClient');
    expect(client.Properties!.CallbackURLs).toContain('https://nerdytoddgerdy.github.io/gerdquest-calendar/create/');
  });
});

const endpoint = process.env.DYNAMODB_ENDPOINT;
const table = `studio-test-${process.pid}`;

describe.skipIf(!endpoint)('studio repository on DynamoDB Local', () => {
  const client = new DynamoDBClient({ endpoint, region: 'us-east-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } });
  const repo = studioRepository(DynamoDBDocumentClient.from(client), table);
  const row: DraftRow = { id: 'd1', owner: 'maker', title: 'T', status: 'draft', revision: 0, problems: 3, updated: '2026-12-12T00:00:00.000Z' };

  beforeAll(async () => {
    await client.send(
      new CreateTableCommand({
        TableName: table,
        BillingMode: 'PAY_PER_REQUEST',
        AttributeDefinitions: [
          { AttributeName: 'pk', AttributeType: 'S' },
          { AttributeName: 'sk', AttributeType: 'S' },
        ],
        KeySchema: [
          { AttributeName: 'pk', KeyType: 'HASH' },
          { AttributeName: 'sk', KeyType: 'RANGE' },
        ],
      }),
    );
  });
  afterAll(async () => {
    await client.send(new DeleteTableCommand({ TableName: table }));
  });

  it('creates, lists and saves only from the current revision', async () => {
    await repo.create(row);
    await expect(repo.create(row)).rejects.toThrow();
    expect((await repo.list()).map((d) => d.id)).toEqual(['d1']);
    const saved = await repo.save('d1', 0, { title: 'New', problems: 0, updated: '2026-12-12T01:00:00.000Z', status: 'draft' });
    expect(saved).toMatchObject({ title: 'New', revision: 1, problems: 0 });
    expect(await repo.save('d1', 0, { title: 'Stale', problems: 0, updated: 'x', status: 'draft' })).toBe(false);
    expect(await repo.save('missing', 0, { title: 'x', problems: 0, updated: 'x', status: 'draft' })).toBe(false);
  });

  it('moves status only from the allowed ones, with a note', async () => {
    expect(await repo.setStatus('d1', ['submitted'], 'approved', 'x')).toBe(false);
    expect(await repo.setStatus('d1', ['draft'], 'submitted', 'x')).toBe(true);
    expect(await repo.setStatus('d1', ['submitted', 'approved'], 'draft', 'y', 'Fix day 2')).toBe(true);
    expect(await repo.get('d1')).toMatchObject({ status: 'draft', note: 'Fix day 2' });
  });

  it('reassigns, removes, and records each image once', async () => {
    expect(await repo.reassign('maker', 'joined')).toBe(1);
    expect((await repo.get('d1'))!.owner).toBe('joined');
    await repo.remove('d1');
    expect(await repo.get('d1')).toBeNull();
    expect(await repo.addImage('a'.repeat(64), 'joined', 'x')).toBe(true);
    expect(await repo.addImage('a'.repeat(64), 'joined', 'x')).toBe(false);
    expect(await repo.hasImage('a'.repeat(64))).toBe(true);
  });
});
