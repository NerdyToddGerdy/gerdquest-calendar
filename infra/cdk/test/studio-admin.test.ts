// The creator page's Admin tab (ADR 0012): studio people on the identity
// service, campaign totals on the analytics service. Admins only.
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import type { StudioGroup } from '@gerdquest/api-types/studio';
import { makeHandler as identityHandler } from '../lib/services/identity/handlers/api.js';
import { campaignStats, makeHandler as statsHandler } from '../lib/services/analytics/handlers/admin.js';
import { makeHandler as ownersHandler } from '../lib/services/analytics/handlers/owners.js';
import type { PeopleDirectory, PoolUser } from '../lib/services/identity/studioPeople.js';
import type { Directory } from '../lib/services/identity/linking.js';
import { byType, synth } from './helpers.js';

const ev = (routeKey: string, claims: Record<string, unknown> | undefined, o: { body?: unknown; sub?: string; query?: Record<string, string> } = {}) =>
  ({
    routeKey,
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
    isBase64Encoded: false,
    pathParameters: o.sub ? { sub: o.sub } : undefined,
    queryStringParameters: o.query,
    requestContext: { authorizer: claims ? { jwt: { claims, scopes: [] } } : undefined },
  }) as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;

const admin = { sub: 's-ann', username: 'ann', token_use: 'access', 'cognito:groups': '[owners]' };
const creator = { sub: 's-bob', username: 'bob', token_use: 'access', 'cognito:groups': '[creators]' };

function people(): PeopleDirectory & { groups: Map<string, Set<string>>; users: PoolUser[] } {
  const users: PoolUser[] = [
    { username: 'ann', sub: 's-ann', email: 'ann@example.com', enabled: true },
    { username: 'bob', sub: 's-bob', email: 'bob@example.com', enabled: true },
    { username: 'cat', sub: 's-cat', email: 'cat@example.com', enabled: true },
  ];
  const groups = new Map<string, Set<string>>([
    ['ann', new Set(['owners'])],
    ['bob', new Set(['creators'])],
    ['cat', new Set()],
  ]);
  return {
    users,
    groups,
    members: async (g) => users.filter((u) => groups.get(u.username)!.has(g)),
    byEmail: async (e) => users.filter((u) => u.email === e),
    bySub: async (s) => users.find((u) => u.sub === s) ?? null,
    groupsOf: async (n) => [...groups.get(n)!],
    add: async (n, g) => void groups.get(n)!.add(g),
    remove: async (n, g) => void groups.get(n)!.delete(g),
  };
}

async function identity(event: APIGatewayProxyEventV2WithJWTAuthorizer, dir = people()) {
  const res = (await identityHandler({} as Directory, async () => {}, dir)(event)) as APIGatewayProxyStructuredResultV2;
  return { status: res.statusCode, body: res.body ? JSON.parse(String(res.body)) : undefined, dir };
}

describe('studio people (identity service)', () => {
  it('is for admins only', async () => {
    expect((await identity(ev('GET /v1/admin/studio/people', creator))).status).toBe(403);
    expect((await identity(ev('GET /v1/admin/studio/people', undefined))).status).toBe(401);
  });

  it('lists everyone with any studio level, with their levels', async () => {
    const { status, body } = await identity(ev('GET /v1/admin/studio/people', admin));
    expect(status).toBe(200);
    expect(body.people).toEqual([
      { sub: 's-ann', email: 'ann@example.com', levels: ['owners'], enabled: true },
      { sub: 's-bob', email: 'bob@example.com', levels: ['creators'], enabled: true },
    ]);
  });

  it('adds someone by email, and changes their levels', async () => {
    const dir = people();
    const added = await identity(ev('PUT /v1/admin/studio/people', admin, { body: { email: 'cat@example.com', levels: ['creators'] } }), dir);
    expect(added.body).toEqual({ sub: 's-cat', email: 'cat@example.com', levels: ['creators'], enabled: true });
    await identity(ev('PUT /v1/admin/studio/people', admin, { body: { email: 'cat@example.com', levels: ['creators', 'editors'] satisfies StudioGroup[] } }), dir);
    expect([...dir.groups.get('cat')!].sort()).toEqual(['creators', 'editors']);
  });

  it('says so when no account has the email (they sign in to the game once first)', async () => {
    const out = await identity(ev('PUT /v1/admin/studio/people', admin, { body: { email: 'nobody@example.com', levels: ['creators'] } }));
    expect([out.status, out.body.error]).toEqual([404, 'no_account']);
  });

  it('removes someone from the studio, every level at once', async () => {
    const dir = people();
    expect((await identity(ev('DELETE /v1/admin/studio/people/{sub}', admin, { sub: 's-bob' }), dir)).status).toBe(204);
    expect(dir.groups.get('bob')!.size).toBe(0);
  });

  it('never lets an admin take away their own Admin level', async () => {
    const dir = people();
    const del = await identity(ev('DELETE /v1/admin/studio/people/{sub}', admin, { sub: 's-ann' }), dir);
    const put = await identity(ev('PUT /v1/admin/studio/people', admin, { body: { email: 'ann@example.com', levels: ['creators'] } }), dir);
    expect([del.status, put.status, put.body.error]).toEqual([409, 409, 'self_lockout']);
    expect(dir.groups.get('ann')!.has('owners')).toBe(true);
  });

  it('refuses a level that isn’t one of the studio’s', async () => {
    expect((await identity(ev('PUT /v1/admin/studio/people', admin, { body: { email: 'cat@example.com', levels: ['root'] } }))).status).toBe(400);
  });

  it('is routed behind the JWT authorizer, with the rights to change groups', () => {
    const stack = synth({ stage: 'dev' }).find((s) => s.stack.endsWith('-identity'))!;
    const routes = byType(stack, 'AWS::ApiGatewayV2::Route').map(([, r]) => r.Properties!);
    for (const key of ['GET /v1/admin/studio/people', 'PUT /v1/admin/studio/people', 'DELETE /v1/admin/studio/people/{sub}']) {
      expect(routes.find((r) => r.RouteKey === key)?.AuthorizationType, key).toBe('JWT');
    }
    const doc = JSON.stringify(byType(stack, 'AWS::IAM::Policy').map(([, p]) => p.Properties!.PolicyDocument));
    expect(doc).toContain('cognito-idp:AdminAddUserToGroup');
    expect(doc).toContain('cognito-idp:AdminRemoveUserFromGroup');
  });
});

describe('campaign totals (analytics service)', () => {
  const day = (m: Record<string, number>) => new Map(Object.entries(m));
  const counters = {
    '2027-03-10': day({ 'campaign_started#verdant': 2, 'page_completed#verdant#w1': 5, 'campaign_rated#verdant#4': 1 }),
    '2027-03-09': day({ 'campaign_started#verdant': 1, 'campaign_finished#verdant': 1, 'page_completed#halcyon#w3': 7 }),
    '2027-02-01': day({ 'campaign_started#verdant': 100 }),
  } as Record<string, Map<string, number>>;
  const read = async (d: string) => counters[d] ?? new Map<string, number>();
  const now = new Date('2027-03-10T12:00:00Z');

  it('sums each campaign over the days asked for, and no further back, with its pages per day oldest first', async () => {
    const out = await campaignStats(read, 7, now);
    expect(out.days).toBe(7);
    expect(out.campaigns).toEqual([
      { campaign: 'verdant', started: 3, finished: 1, pages: 5, ratings: 1, stars: 4, daily: [0, 0, 0, 0, 0, 0, 5] },
      { campaign: 'halcyon', started: 0, finished: 0, pages: 7, ratings: 0, stars: null, daily: [0, 0, 0, 0, 0, 7, 0] },
    ]);
  });

  const ownedBy = async (sub: string) => new Set(sub === 'maker' ? ['halcyon'] : [])

  it('is for admins only, and checks the days', async () => {
    const h = statsHandler(read, ownedBy, () => now);
    const call = async (claims: Record<string, unknown> | undefined, query?: Record<string, string>) => ((await h(ev('GET /v1/admin/campaigns', claims, { query }))) as APIGatewayProxyStructuredResultV2).statusCode;
    expect(await call(undefined)).toBe(401);
    expect(await call(creator)).toBe(403);
    expect(await call(admin)).toBe(200);
    expect(await call(admin, { days: '400' })).toBe(400);
  });

  it("gives a creator only their own campaigns' numbers (ADR 0013)", async () => {
    const h = statsHandler(read, ownedBy, () => now);
    const call = async (claims: Record<string, unknown> | undefined) => (await h(ev('GET /v1/creator/campaigns', claims, { query: { days: '7' } }))) as APIGatewayProxyStructuredResultV2;
    expect((await call(undefined)).statusCode).toBe(401);
    expect((await call({ sub: 'player' })).statusCode).toBe(403);
    const mine = await call({ ...creator, sub: 'maker' });
    expect(mine.statusCode).toBe(200);
    expect(JSON.parse(mine.body!).campaigns.map((c: { campaign: string }) => c.campaign)).toEqual(['halcyon']);
    expect(JSON.parse((await call({ ...creator, sub: 'someone-else' })).body!).campaigns).toEqual([]);
  });

  it('records who owns a published campaign, and forgets it with no owner', async () => {
    const said: string[] = [];
    const h = ownersHandler({ set: async (id, o) => void said.push(`${id}=${o}`), clear: async (id) => void said.push(`${id}=-`) });
    await h({ detail: { campaignId: 'halcyon', owner: 'maker' } } as never);
    await h({ detail: { campaignId: 'halcyon', owner: null } } as never);
    await expect(h({ detail: { campaignId: 'Not An Id', owner: 'x' } } as never)).rejects.toThrow();
    expect(said).toEqual(['halcyon=maker', 'halcyon=-']);
  });
});
