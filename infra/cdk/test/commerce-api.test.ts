import { CreateTableCommand, DeleteTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '@questender/engine/content/catalog';
import { ALL_PACKS } from '@questender/engine/content/allPacks';
import { KNOWN_IDS } from '@questender/engine/content';
import { parsePack, parseReleased } from '@questender/engine/packSchema';
import { packVersion } from '@questender/engine/packVersion';
import type { Campaign } from '@questender/engine/types';
import { publishedList } from '../lib/services/commerce/published.js';
import { backfillCovers, liftCover, publishCampaign } from '../lib/services/commerce/publish.js';
import { CATALOG_MAX_AGE, makeHandler, todayIn } from '../lib/services/commerce/handlers/api.js';
import { commerceRepository, type CatalogRow, type CommerceRepository } from '../lib/services/commerce/repository.js';
import type { PackStore } from '../lib/services/commerce/packStore.js';
import { LISTING_FIELDS, MAX_RUNS_PER_CAMPAIGN } from '@gerdquest/api-types/commerce';

// Commerce date release (#3, step 2): who gets which pages, and when.
// The handler runs against an in-memory repository; the repository itself
// runs against DynamoDB Local when DYNAMODB_ENDPOINT is set (as in CI).

const pack = (id: string): Campaign => {
  const c = ALL_PACKS.find((p) => p.id === id);
  if (!c) throw new Error(id);
  return JSON.parse(JSON.stringify(c));
};
// Stand-ins for paid campaigns: a year-round one (Brightwatch) and a seasonal one (February).
const PAID = { ...pack('brightwatch'), id: 'paid-year' };
const SEASONAL = { ...pack('thaw'), id: 'paid-feb' };
const FREE = { ...pack('tutorial'), id: 'free-one' };

function memoryRepo(): CommerceRepository & { rows: Map<string, unknown> } {
  const rows = new Map<string, unknown>();
  const catalog = new Map<string, CatalogRow>();
  return {
    rows,
    getCatalog: async (id) => catalog.get(id) ?? null,
    listCatalog: async () => [...catalog.values()],
    putCatalog: async (r) => void catalog.set(r.campaignId, r),
    owns: async (sub, id) => rows.has(`${sub}|OWNS#${id}`),
    grant: async (sub, id, source) => void rows.set(`${sub}|OWNS#${id}`, source),
    hasRun: async (sub, id, d) => rows.has(`${sub}|RUN#${id}#${d}`),
    addRun: async (sub, id, d) => {
      const k = `${sub}|RUN#${id}#${d}`;
      if (rows.has(k)) return false;
      rows.set(k, 1);
      return true;
    },
    countRuns: async (sub, id) => [...rows.keys()].filter((k) => k.startsWith(`${sub}|RUN#${id}#`)).length,
    deleteUser: async (sub) => {
      for (const k of [...rows.keys()]) if (k.startsWith(`${sub}|`)) rows.delete(k);
    },
    mergeUser: async () => ({ moved: 0 }),
  };
}

const store: PackStore = {
  async get(id, version) {
    const c = [PAID, SEASONAL, FREE].find((p) => p.id === id);
    if (!c || packVersion(c) !== version) throw new Error(`no pack ${id}@${version}`);
    return c;
  },
};

async function setup(nowIso: string) {
  const repo = memoryRepo();
  for (const [c, free] of [[PAID, false], [SEASONAL, false], [FREE, true]] as const) {
    const { pages: _p, content: _c, calendar: _k, legacy: _l, ...entry } = c;
    await repo.putCatalog({ campaignId: c.id, version: packVersion(c), free, entry, updated: 0 });
  }
  let now = new Date(nowIso);
  const handler = makeHandler({ repo, packs: store, now: () => now });
  const call = async (routeKey: string, o: { sub?: string | null; id?: string; body?: unknown; query?: Record<string, string> } = {}) => {
    const sub = o.sub === undefined ? 'player-a' : o.sub;
    const event = {
      routeKey,
      pathParameters: o.id ? { campaignId: o.id } : undefined,
      queryStringParameters: o.query,
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
      isBase64Encoded: false,
      requestContext: { authorizer: sub ? { jwt: { claims: { sub }, scopes: [] } } : undefined },
    } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
    const res = (await handler(event)) as APIGatewayProxyStructuredResultV2;
    return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : undefined, headers: res.headers };
  };
  return { repo, call, setNow: (iso: string) => void (now = new Date(iso)) };
}

const TZ = 'America/Denver';

describe('todayIn', () => {
  it('gives the date in the zone, and null for a zone Intl does not know', () => {
    const t = new Date('2027-03-10T05:30:00Z');
    expect(todayIn('America/Denver', t)).toBe('2027-03-09');
    expect(todayIn('Asia/Tokyo', t)).toBe('2027-03-10');
    expect(todayIn('Mars/Olympus', t)).toBeNull();
  });
});

describe('commerce API', () => {
  it('needs a signed-in player (health aside)', async () => {
    const { call } = await setup('2027-03-10T18:00:00Z');
    expect((await call('GET /v1/health', { sub: null })).status).toBe(200);
    expect((await call('GET /v1/library', { sub: null })).status).toBe(401);
  });

  it('lists free campaigns and owned ones only', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    const ids = async () => (await call('GET /v1/library')).body.campaigns.map((c: { entry: { id: string }; access: string }) => `${c.entry.id}:${c.access}`);
    expect(await ids()).toEqual(['free-one:free']);
    await repo.grant('player-a', 'paid-year', 'grant');
    expect(await ids()).toEqual(['paid-year:owned', 'free-one:free']);
    expect((await call('GET /v1/library', { sub: 'player-b' })).body.campaigns).toHaveLength(1);
  });

  it('refuses pages and runs of a campaign the player does not own', async () => {
    const { call } = await setup('2027-03-10T18:00:00Z');
    expect((await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: '2027-03-01', tz: TZ } })).status).toBe(403);
    expect((await call('GET /v1/packs/{campaignId}/pages', { id: 'paid-year', query: { start: '2027-03-01', tz: TZ } })).status).toBe(403);
    expect((await call('GET /v1/packs/{campaignId}/pages', { id: 'nope', query: { start: '2027-03-01', tz: TZ } })).status).toBe(404);
  });

  it('accepts only a start date the app offers today, once, and refuses a backdated one', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    await repo.grant('player-a', 'paid-year', 'grant');
    const bad = await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: '2026-01-05', tz: TZ } });
    expect(bad.status).toBe(422);
    expect(bad.body.error).toBe('bad_start');
    const offered: string[] = bad.body.detail.replace('start dates offered today: ', '').split(', ');
    expect(offered.length).toBeGreaterThan(0);
    const start = offered[0]!;
    expect((await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: start, tz: TZ } })).body).toEqual({ campaignId: 'paid-year', startDate: start, created: true });
    const again = await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: start, tz: TZ } });
    expect([again.status, again.body.created]).toEqual([200, false]);
    expect((await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: start, tz: 'Nowhere/Land' } })).status).toBe(400);
  });

  it('releases only the pages unlocked today, and more as the days pass', async () => {
    const { call, repo, setNow } = await setup('2027-03-10T18:00:00Z');
    await repo.grant('player-a', 'paid-year', 'grant');
    const offered: string[] = (await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: '1999-01-01', tz: TZ } })).body.detail
      .replace('start dates offered today: ', '')
      .split(', ');
    const start = offered.sort()[0]!;
    await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: start, tz: TZ } });
    expect((await call('GET /v1/packs/{campaignId}/pages', { id: 'paid-year', query: { start: '2027-03-09', tz: TZ } })).body.error).toBe('no_run');

    const get = async () => (await call('GET /v1/packs/{campaignId}/pages', { id: 'paid-year', query: { start, tz: TZ } })).body;
    const first = await get();
    expect(first.format).toBe('released');
    expect(first.released).toBeGreaterThan(0);
    expect(first.released).toBeLessThan(PAID.pages.length);
    // Exactly the released pages; the rest of the text isn't anywhere in the response.
    expect(first.pages).toHaveLength(first.released);
    const text = JSON.stringify(first);
    for (const p of PAID.pages.slice(first.released)) if (p.text.length > 40) expect(text).not.toContain(p.text);
    // It loads in the app.
    expect(parseReleased(first, KNOWN_IDS, 'paid-year').pages).toHaveLength(PAID.pages.length);

    setNow('2027-03-17T18:00:00Z');
    expect((await get()).released).toBeGreaterThan(first.released);
  });

  it('without a start date, sends no pages: only the entry, heroes and dates (choosing a campaign)', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    expect((await call('GET /v1/packs/{campaignId}/pages', { id: 'paid-year', query: { tz: TZ } })).status).toBe(403);
    await repo.grant('player-a', 'paid-year', 'grant');
    const r = (await call('GET /v1/packs/{campaignId}/pages', { id: 'paid-year', query: { tz: TZ } })).body;
    expect([r.released, r.pages]).toEqual([0, []]);
    expect(r.dates).toHaveLength(PAID.pages.length);
    const got = parseReleased(r, KNOWN_IDS, 'paid-year');
    expect(got.pages.every((p) => p.text === '')).toBe(true);
  });

  it('never lets a response be cached in between', async () => {
    const { call } = await setup('2027-03-10T18:00:00Z');
    expect((await call('GET /v1/library')).headers?.['cache-control']).toBe('private, no-store');
  });

  it('opens a seasonal campaign only in its month', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    await repo.grant('player-a', 'paid-feb', 'grant');
    expect((await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-feb', body: { startDate: '2027-02-01', tz: TZ } })).body.detail).toBe('start dates offered today: none');
    const feb = await setup('2027-02-03T18:00:00Z');
    await feb.repo.grant('player-a', 'paid-feb', 'grant');
    expect((await feb.call('POST /v1/packs/{campaignId}/runs', { id: 'paid-feb', body: { startDate: '2027-02-01', tz: TZ } })).status).toBe(201);
    const got = (await feb.call('GET /v1/packs/{campaignId}/pages', { id: 'paid-feb', query: { start: '2027-02-01', tz: TZ } })).body;
    expect(got.released).toBe(3);
  });

  it('caps runs per campaign, and forgets a player entirely on DELETE /v1/me', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    await repo.grant('player-a', 'free-one', 'grant');
    for (let i = 0; i < 50; i++) await repo.addRun('player-a', 'free-one', `x${i}`);
    const start = (await call('POST /v1/packs/{campaignId}/runs', { id: 'free-one', body: { startDate: '1999-01-01', tz: TZ } })).body.detail.split(': ')[1].split(', ')[0];
    expect((await call('POST /v1/packs/{campaignId}/runs', { id: 'free-one', body: { startDate: start, tz: TZ } })).status).toBe(429);
    expect((await call('DELETE /v1/me')).status).toBe(204);
    expect([...repo.rows.keys()].filter((k) => k.startsWith('player-a|'))).toEqual([]);
  });
});

const endpoint = process.env.DYNAMODB_ENDPOINT;
const table = `commerce-test-${process.pid}`;

describe.skipIf(!endpoint)('commerce repository on DynamoDB Local', () => {
  const client = new DynamoDBClient({ endpoint, region: 'us-east-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } });
  const repo = commerceRepository(DynamoDBDocumentClient.from(client), table);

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

  it('stores the catalog, entitlements and runs per player', async () => {
    await repo.putCatalog({ campaignId: 'c1', version: 'v1', free: false, entry: { id: 'c1', title: 'One' }, updated: 1 });
    expect(await repo.getCatalog('c1')).toEqual({ campaignId: 'c1', version: 'v1', free: false, entry: { id: 'c1', title: 'One' }, updated: 1 });
    expect((await repo.listCatalog()).map((r) => r.campaignId)).toEqual(['c1']);
    expect(await repo.owns('u1', 'c1')).toBe(false);
    await repo.grant('u1', 'c1', 'grant');
    expect([await repo.owns('u1', 'c1'), await repo.owns('u2', 'c1')]).toEqual([true, false]);
    expect(await repo.addRun('u1', 'c1', '2027-03-01')).toBe(true);
    expect(await repo.addRun('u1', 'c1', '2027-03-01')).toBe(false);
    await repo.addRun('u1', 'c10', '2027-03-01');
    expect([await repo.countRuns('u1', 'c1'), await repo.hasRun('u1', 'c1', '2027-03-01'), await repo.hasRun('u2', 'c1', '2027-03-01')]).toEqual([1, true, false]);
    await repo.deleteUser('u1');
    expect([await repo.owns('u1', 'c1'), await repo.countRuns('u1', 'c1'), await repo.countRuns('u1', 'c10')]).toEqual([false, 0, 0]);
    expect(await repo.getCatalog('c1')).not.toBeNull();
  });

  it('merges two accounts: every campaign and run of both, past the run cap, and the old account emptied', async () => {
    await repo.grant('g', 'paid-a', 'stripe');
    await repo.grant('g', 'paid-b', 'gift');
    await repo.grant('e', 'paid-a', 'promo');
    for (let i = 0; i < MAX_RUNS_PER_CAMPAIGN; i++) await repo.addRun('e', 'paid-a', `2027-01-${String((i % 28) + 1).padStart(2, '0')}-${i}`);
    await repo.addRun('g', 'paid-a', '2028-01-01');
    await repo.addRun('g', 'paid-b', '2028-02-01');
    await repo.mergeUser('g', 'e');
    expect([await repo.owns('e', 'paid-a'), await repo.owns('e', 'paid-b')]).toEqual([true, true]);
    expect(await repo.countRuns('e', 'paid-a')).toBe(MAX_RUNS_PER_CAMPAIGN + 1);
    expect(await repo.hasRun('e', 'paid-b', '2028-02-01')).toBe(true);
    expect([await repo.owns('g', 'paid-a'), await repo.countRuns('g', 'paid-a')]).toEqual([false, 0]);
    expect(await repo.mergeUser('g', 'e')).toEqual({ moved: 0 });
  });
});

// Archiving (`npm run pack:archive`): no longer offered, but nobody who has it loses it, and nothing is deleted.
describe('the public catalog (the Bookshop)', () => {
  it('lists every offered campaign to anyone, free and paid, with nothing from inside the story', async () => {
    const { call } = await setup('2027-03-10T18:00:00Z');
    const res = await call('GET /v1/catalog', { sub: null });
    expect(res.status).toBe(200);
    const got = res.body.campaigns as { entry: Record<string, unknown>; free: boolean }[];
    expect(got.map((c) => `${c.entry.id}:${c.free ? 'free' : 'paid'}`).sort()).toEqual(['free-one:free', 'paid-feb:paid', 'paid-year:paid']);
    for (const c of got) {
      expect(Object.keys(c.entry).every((k) => (LISTING_FIELDS as readonly string[]).includes(k)), Object.keys(c.entry).join()).toBe(true);
      for (const secret of ['heroIds', 'startHero', 'startItems', 'lootTable', 'pages', 'content']) expect(c.entry).not.toHaveProperty(secret);
      expect(c.entry.title).toEqual(expect.any(String));
    }
  });

  it('is the same for everyone, so browsers may keep it a while', async () => {
    const { call } = await setup('2027-03-10T18:00:00Z');
    const a = await call('GET /v1/catalog', { sub: null });
    const b = await call('GET /v1/catalog', { sub: 'player-a' });
    expect(b.body).toEqual(a.body);
    expect(a.headers?.['cache-control']).toBe(`public, max-age=${CATALOG_MAX_AGE}`);
  });

  it('leaves archived campaigns out', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    await repo.putCatalog({ ...(await repo.getCatalog('paid-year'))!, archived: 1 });
    const ids = (await call('GET /v1/catalog', { sub: null })).body.campaigns.map((c: { entry: { id: string } }) => c.entry.id);
    expect(ids).not.toContain('paid-year');
  });
});

describe('archived campaigns', () => {
  const archive = async (repo: CommerceRepository, id: string) => repo.putCatalog({ ...(await repo.getCatalog(id))!, archived: 1 });
  const offeredStart = async (call: Awaited<ReturnType<typeof setup>>['call'], id: string) =>
    (await call('POST /v1/packs/{campaignId}/runs', { id, body: { startDate: '1999-01-01', tz: TZ } })).body.detail.split(': ')[1].split(', ')[0] as string;
  const library = async (call: Awaited<ReturnType<typeof setup>>['call'], sub = 'player-a') =>
    (await call('GET /v1/library', { sub })).body.campaigns.map((c: { entry: { id: string }; archived?: boolean }) => `${c.entry.id}${c.archived ? ':archived' : ''}`);

  it('a free one leaves the library and takes no new runs; a player with a run keeps playing it', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    const start = await offeredStart(call, 'free-one');
    expect((await call('POST /v1/packs/{campaignId}/runs', { id: 'free-one', body: { startDate: start, tz: TZ } })).status).toBe(201);
    await archive(repo, 'free-one');
    // Player A has a run: it's still in their library (marked archived), and its pages still come.
    expect(await library(call)).toEqual(['free-one:archived']);
    expect((await call('GET /v1/packs/{campaignId}/pages', { id: 'free-one', query: { tz: TZ, start } })).status).toBe(200);
    // Player B never started it: it's gone for them, and can't be started.
    expect(await library(call, 'player-b')).toEqual([]);
    expect((await call('POST /v1/packs/{campaignId}/runs', { sub: 'player-b', id: 'free-one', body: { startDate: start, tz: TZ } })).status).toBe(404);
    // Even player A can't start a second run of it.
    const other = (await call('POST /v1/packs/{campaignId}/runs', { id: 'free-one', body: { startDate: '1999-01-01', tz: TZ } }));
    expect(other.status).toBe(410);
    expect(other.body.error).toBe('archived');
  });

  it('a paid one stays with whoever bought it, who may still start it', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    await repo.grant('player-a', 'paid-year', 'grant');
    await archive(repo, 'paid-year');
    expect(await library(call)).toContain('paid-year:archived');
    const start = await offeredStart(call, 'paid-year');
    expect((await call('POST /v1/packs/{campaignId}/runs', { id: 'paid-year', body: { startDate: start, tz: TZ } })).status).toBe(201);
    expect(await library(call, 'player-b')).not.toContain('paid-year:archived');
  });

  it('restoring offers it again exactly as it was', async () => {
    const { call, repo } = await setup('2027-03-10T18:00:00Z');
    const before = await repo.getCatalog('free-one');
    await archive(repo, 'free-one');
    const { archived: _a, ...offered } = (await repo.getCatalog('free-one'))!;
    await repo.putCatalog(offered);
    expect(await repo.getCatalog('free-one')).toEqual(before);
    expect(await library(call, 'player-b')).toEqual(['free-one']);
  });
});

describe('the Published table (pack:list)', () => {
  it('lists offered campaigns first, then archived ones, each by title', async () => {
    const { repo } = await setup('2027-03-10T18:00:00Z');
    await repo.putCatalog({ ...(await repo.getCatalog('paid-year'))!, archived: Date.parse('2027-03-01T00:00:00Z') });
    const list = publishedList(await repo.listCatalog());
    expect(list.map((p) => [p.campaignId, p.archived])).toEqual([
      ...list.filter((p) => !p.archived).map((p) => [p.campaignId, null]),
      ['paid-year', '2027-03-01T00:00:00.000Z'],
    ]);
    expect(list.filter((p) => !p.archived).map((p) => p.title)).toEqual(list.filter((p) => !p.archived).map((p) => p.title).sort((a, b) => a.localeCompare(b)));
  });
});

describe('publishing and archiving from the creator page (ADR 0012)', () => {
  const ADMIN = '[owners]';
  async function admin() {
    const repo = memoryRepo();
    const files = new Map<string, Campaign>();
    const packs: PackStore = { get: async (id, v) => files.get(`${id}@${v}`) ?? Promise.reject(new Error(`no pack ${id}@${v}`)) };
    const writer = { put: async (id: string, v: string, c: Campaign) => void files.set(`${id}@${v}`, JSON.parse(JSON.stringify(c))) };
    const handler = makeHandler({ repo, packs, writer, now: () => new Date('2027-03-10T18:00:00Z') });
    const call = async (routeKey: string, o: { groups?: string; id?: string; body?: unknown } = {}) => {
      const event = {
        routeKey,
        pathParameters: o.id ? { campaignId: o.id } : undefined,
        body: o.body === undefined ? undefined : JSON.stringify(o.body),
        isBase64Encoded: false,
        requestContext: { authorizer: { jwt: { claims: { sub: 'boss', 'cognito:groups': o.groups ?? ADMIN }, scopes: [] } } },
      } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
      const res = (await handler(event)) as APIGatewayProxyStructuredResultV2;
      return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : undefined };
    };
    return { repo, files, call };
  }
  const draft = (over: Partial<Campaign> = {}) => ({ ...pack('brightwatch'), id: 'sunken-bells', title: 'Sunken Bells', ...over });

  it('is for admins only', async () => {
    const { call } = await admin();
    for (const [route, body] of [['GET /v1/admin/packs', undefined], ['POST /v1/admin/packs', { pack: draft(), free: true }]] as const) {
      expect((await call(route, { groups: '[creators]', body })).status, route).toBe(403);
    }
  });

  it('publishes a pack that checks out, and lists it', async () => {
    const { call, files } = await admin();
    const out = await call('POST /v1/admin/packs', { body: { pack: draft(), free: true } });
    expect(out.status).toBe(200);
    expect(out.body).toMatchObject({ campaignId: 'sunken-bells', previous: null, archived: false });
    expect(files.has(`sunken-bells@${out.body.version}`)).toBe(true);
    const list = (await call('GET /v1/admin/packs')).body.published;
    expect(list).toEqual([expect.objectContaining({ campaignId: 'sunken-bells', title: 'Sunken Bells', free: true, archived: null })]);
  });

  it('refuses a pack that doesn\'t check out, saying what to fix', async () => {
    const { call } = await admin();
    const out = await call('POST /v1/admin/packs', { body: { pack: { id: 'broken', title: 'Broken' }, free: true } });
    expect(out.status).toBe(422);
    expect(out.body.error).toBe('pack_problems');
    expect(out.body.problems.length).toBeGreaterThan(0);
  });

  it('refuses an update that would break saved runs, and a campaign id the game ships with', async () => {
    const { call } = await admin();
    await call('POST /v1/admin/packs', { body: { pack: draft(), free: true } });
    // The last page dropped: a saved run that reached it would lose it.
    const shorter = draft({ pages: draft().pages.slice(0, -1), pageCount: draft().pages.length - 1 });
    const out = await call('POST /v1/admin/packs', { body: { pack: shorter, free: true } });
    expect([out.status, out.body.problems[0]]).toEqual([422, expect.stringContaining('would break saved runs')]);
    const bundled = await call('POST /v1/admin/packs', { body: { pack: pack('brightwatch'), free: true } });
    expect([bundled.status, bundled.body.detail]).toEqual([422, expect.stringContaining('ships with the game')]);
  });

  it('archives and restores, and a new version keeps it archived', async () => {
    const { call } = await admin();
    await call('POST /v1/admin/packs', { body: { pack: draft(), free: true } });
    expect((await call('POST /v1/admin/packs/{campaignId}/archive', { id: 'sunken-bells', body: { archived: true } })).body).toEqual({ campaignId: 'sunken-bells', archived: true });
    const again = await call('POST /v1/admin/packs', { body: { pack: draft({ blurb: 'New words.' }), free: true } });
    expect(again.body.archived).toBe(true);
    expect((await call('GET /v1/admin/packs')).body.published[0].archived).not.toBeNull();
    await call('POST /v1/admin/packs/{campaignId}/archive', { id: 'sunken-bells', body: { archived: false } });
    expect((await call('GET /v1/admin/packs')).body.published[0].archived).toBeNull();
    expect((await call('POST /v1/admin/packs/{campaignId}/archive', { id: 'nope', body: { archived: true } })).status).toBe(404);
  });
});

// Bookshop covers: the studio's own cover, else the first page's picture. Never in the pack players get,
// and beside the listing's entry, not in it, so older apps (strict schemas) still read every pack and entry.
describe('Bookshop covers', () => {
  const img = (c: string) => ({ key: `img/${c.repeat(64)}.webp`, alt: `picture ${c}` });
  const studioPack = (o: { cover?: boolean; pictures?: boolean } = {}): Campaign => {
    const c = { ...pack('tutorial'), id: 'studio-one', tutorial: undefined, packFormat: 5 } as Campaign;
    if (o.pictures !== false) c.pages = c.pages.map((p, i) => (i === 1 ? { ...p, image: img('b') } : i === 2 ? { ...p, image: img('c') } : p));
    if (o.cover) c.theme = { ...c.theme!, cover: img('a') };
    return c;
  };

  it("takes the studio's cover out of the pack, or the first picture, or none", () => {
    const own = liftCover(studioPack({ cover: true }));
    expect(own.cover).toEqual(img('a'));
    expect(own.campaign.theme).not.toHaveProperty('cover');
    expect(liftCover(studioPack()).cover).toEqual(img('b'));
    expect(liftCover(studioPack({ pictures: false })).cover).toBeNull();
  });

  it('publishes the cover beside the listing, never in the pack or the entry, and backfills older rows', async () => {
    const repo = memoryRepo();
    const written: Campaign[] = [];
    const deps = { repo, packs: store, writer: { put: async (_id: string, _v: string, c: Campaign) => void written.push(c) } };
    const out = await publishCampaign(deps, studioPack({ cover: true }), true);
    expect(out.ok).toBe(true);
    expect(written[0].theme).not.toHaveProperty('cover');
    expect((await repo.getCatalog('studio-one'))!.cover).toEqual(img('a'));
    expect((await repo.getCatalog('studio-one'))!.entry.theme).not.toHaveProperty('cover');
    // What players get is still a whole, valid pack.
    expect(() => parsePack(JSON.parse(JSON.stringify(written[0])), KNOWN_IDS)).not.toThrow();

    const handler = makeHandler({ repo, packs: store, now: () => new Date('2027-03-10T18:00:00Z') });
    const res = (await handler({ routeKey: 'GET /v1/catalog', requestContext: {} } as never)) as APIGatewayProxyStructuredResultV2;
    const listed = JSON.parse(res.body!).campaigns.find((c: { entry: { id: string } }) => c.entry.id === 'studio-one');
    expect(listed.cover).toEqual(img('a'));
    expect(listed.entry.theme).not.toHaveProperty('cover');

    // A row published before covers: its first page's picture, from its stored pack; --apply writes it.
    const old = studioPack();
    const { pages: _p, content: _c, calendar: _k, legacy: _l, ...entry } = old;
    await repo.putCatalog({ campaignId: 'old-one', version: 'v1', free: true, entry: { ...entry, id: 'old-one' }, updated: 0 });
    const packs: PackStore = { get: async (id) => (id === 'old-one' ? { ...old, id } : studioPack({ cover: true })) };
    expect(await backfillCovers({ repo, packs }, false)).toEqual([{ campaignId: 'old-one', cover: img('b') }]);
    expect((await repo.getCatalog('old-one'))!.cover).toBeUndefined();
    await backfillCovers({ repo, packs }, true);
    expect((await repo.getCatalog('old-one'))!.cover).toEqual(img('b'));
    expect(await backfillCovers({ repo, packs }, true)).toEqual([]);
  });
});
