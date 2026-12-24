import { createHash } from 'node:crypto';
import { CreateTableCommand, DeleteTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_PACKS } from '@questender/engine/content/allPacks';
import { MAX_DRAFTS_PER_CREATOR, MAX_IMAGE_BYTES, paidPublishProblem, RIGHTS_STATEMENT_VERSION } from '@gerdquest/api-types/studio';
import { groupsOf } from '../lib/shared/groups.js';
import { makeHandler, type Deps } from '../lib/services/studio/handlers/api.js';
import { promotionResult, receivePromotion, recordPromotionResult, type Promotion } from '../lib/services/studio/promote.js';
import { makeHandler as makeMerge } from '../lib/services/studio/handlers/merge.js';
import { builtInProblems, packImages } from '../lib/services/studio/checks.js';
import { seedBuiltIns } from '../lib/services/studio/seed.js';
import { adoptBuiltIns } from '../lib/services/studio/adopt.js';
import { importDraft } from '../lib/services/studio/import.js';
import { studioRepository, type CreatorRequestRow, type DraftRow, type StudioRepository } from '../lib/services/studio/repository.js';
import type { PackRef, StudioStore } from '../lib/services/studio/store.js';
import { byType, synth } from './helpers.js';

// Studio service (ADR 0007): who may do what with drafts and images. The
// handler runs against in-memory stand-ins for its table and buckets.

/** What the creator page sends once its creator confirms they own the content or have the rights to publish it. */
const RIGHTS = { rights: { confirmed: true, version: RIGHTS_STATEMENT_VERSION, aiArt: false } };

/** A pack that passes every check: the tutorial's pages under a new id. */
const goodPack = () => ({ ...JSON.parse(JSON.stringify(ALL_PACKS.find((p) => p.id === 'tutorial'))), id: 'studio-one', title: 'Studio One', tutorial: undefined });

function memory(extra: Pick<Deps, 'promote'> = {}) {
  const drafts = new Map<string, DraftRow>();
  const requests = new Map<string, CreatorRequestRow>();
  const images = new Set<string>();
  const packs = new Map<string, Record<string, unknown>>();
  const live = new Map<string, Record<string, unknown>>();
  let stored = 0;
  const at = (d: PackRef) => (d.packKey ? `${d.id}/${d.packKey}` : d.id);
  /** The pack a draft's row names. */
  const packOf = (id: string) => packs.get(at(drafts.get(id)!));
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
    setPack: async (id, revision, packKey) => {
      const d = drafts.get(id);
      if (d?.revision !== revision) return false;
      d.packKey = packKey;
      return true;
    },
    setStatus: async (id, from, to, updated, note, rights, published, revision) => {
      const d = drafts.get(id);
      if (!d || !from.includes(d.status) || (revision !== undefined && d.revision !== revision)) return false;
      Object.assign(d, { status: to, updated }, note !== undefined ? { note } : {}, rights ? { rights } : {}, published ? { published } : {});
      return true;
    },
    setTesters: async (id, testers) => {
      const d = drafts.get(id);
      if (!d) return false;
      if (testers.length) d.testers = [...testers];
      else delete d.testers;
      return true;
    },
    setSent: async (id, field, copy) => {
      const d = drafts.get(id);
      if (d) d[field] = { ...copy };
    },
    setOwner: async (id, owner, email) => {
      const d = drafts.get(id);
      if (!d) return;
      d.owner = owner;
      if (email) d.ownerEmail = email;
      else delete d.ownerEmail;
    },
    reassign: async (from, to) => {
      const mine = [...drafts.values()].filter((d) => d.owner === from);
      for (const d of mine) d.owner = to;
      return mine.length;
    },
    setOwnerEmail: async (id, email) => {
      const d = drafts.get(id);
      if (d) d.ownerEmail = email;
    },
    remove: async (id) => void drafts.delete(id),
    addImage: async (h) => (images.has(h) ? false : (images.add(h), true)),
    hasImage: async (h) => images.has(h),
    listRequests: async () => [...requests.values()].map((r) => ({ ...r })),
    getRequest: async (sub) => (requests.has(sub) ? { ...requests.get(sub)! } : null),
    putRequest: async (r) => (requests.get(r.sub)?.status === 'pending' ? false : (requests.set(r.sub, { ...r }), true)),
    dismissRequest: async (sub, decided) => {
      const r = requests.get(sub);
      if (r?.status !== 'pending') return false;
      delete r.message;
      Object.assign(r, { status: 'dismissed', decided });
      return true;
    },
    removeRequest: async (sub) => void requests.delete(sub),
  };
  const store: StudioStore = {
    getPack: async (d) => packs.get(at(d)) ?? null,
    putPack: async (id, p) => {
      const packKey = `p${++stored}`;
      packs.set(at({ id, packKey }), JSON.parse(JSON.stringify(p)));
      return packKey;
    },
    dropPack: async (d) => void packs.delete(at(d)),
    deletePack: async (id) => {
      for (const k of [...packs.keys()]) if (k === id || k.startsWith(`${id}/`)) packs.delete(k);
    },
    getLive: async (id) => live.get(id) ?? null,
    putLive: async (id, p) => void live.set(id, JSON.parse(JSON.stringify(p))),
    putImage: async (key) => void put.push(key),
  };
  let n = 0;
  // Stands in for Cognito's GetUser: the token is "token-<sub>", and each sub has one address (or none).
  const addresses: Record<string, string | null> = { maker: 'maker@example.test', tester: 'Tester@Example.test', other: 'other@example.test', boss: 'boss@example.test' };
  const asked: string[] = [];
  const emailOf = async (token: string) => {
    asked.push(token);
    return addresses[token.replace(/^token-/, '')]?.toLowerCase() ?? null;
  };
  const announced: unknown[] = [];
  const handler = makeHandler({ repo, store, emailOf, ...extra, announceOwner: async (d) => void announced.push(d), now: () => new Date('2026-12-12T12:00:00Z'), newId: () => `draft${String(++n).padStart(17, '0')}` });
  const call = async (routeKey: string, o: { sub?: string | null; groups?: string; id?: string; hash?: string; who?: string; body?: unknown } = {}) => {
    const sub = o.sub === undefined ? 'maker' : o.sub;
    const claims: Record<string, string> = sub ? { sub } : {};
    const groups = o.groups ?? '[creators]';
    if (groups) claims['cognito:groups'] = groups;
    const event = {
      routeKey,
      pathParameters: o.id || o.hash || o.who ? { ...(o.id ? { id: o.id } : {}), ...(o.hash ? { hash: o.hash } : {}), ...(o.who ? { sub: o.who } : {}) } : undefined,
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
      headers: sub ? { authorization: `Bearer token-${sub}` } : {},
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
  return { drafts, requests, images, packs, packOf, live, put, repo, store, call, draftWith, addresses, asked, announced };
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
  it('needs a signed-in creator (health aside, and reading what was shared)', async () => {
    const { call } = memory();
    expect((await call('GET /v1/health', { sub: null })).status).toBe(200);
    expect((await call('GET /v1/drafts', { sub: null })).status).toBe(401);
    expect((await call('POST /v1/drafts', { groups: '', body: { title: 'Mine' } })).status).toBe(403);
    expect((await call('POST /v1/drafts', { groups: '[players]', body: { title: 'Mine' } })).body.error).toBe('not_creator');
    // Anyone signed in may list what is shared with them: here, nothing.
    expect((await call('GET /v1/drafts', { groups: '' })).body).toEqual({ drafts: [], reviewer: false, liveEditor: false, creator: false });
    expect((await call('GET /v1/drafts')).body.creator).toBe(true);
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

describe('studio API: testers', () => {
  const share = (call: ReturnType<typeof memory>['call'], id: string, testers: string[], o: { sub?: string; groups?: string } = {}) =>
    call('PUT /v1/drafts/{id}/testers', { id, body: { testers }, ...o });

  it('lets a draft\'s creator share it by email, stored in lower case, once each', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    const r = await share(call, id, ['Tester@Example.test', 'tester@example.test', 'friend@example.test']);
    expect(r.status).toBe(200);
    expect(r.body.testers).toEqual(['friend@example.test', 'tester@example.test']);
    expect(drafts.get(id)!.testers).toEqual(['friend@example.test', 'tester@example.test']);
    // Sharing is not an edit: the revision (and so a review) stays as it was.
    expect(drafts.get(id)!.revision).toBe(1);
    expect((await call('GET /v1/drafts/{id}', { id })).body.draft.testers).toEqual(['friend@example.test', 'tester@example.test']);
    expect((await share(call, id, [])).body.testers).toEqual([]);
    expect(drafts.get(id)!.testers).toBeUndefined();
  });

  it('refuses bad addresses, too many testers, and someone else\'s draft (owners aside)', async () => {
    const { call, draftWith } = memory();
    const id = await draftWith(goodPack());
    expect((await share(call, id, ['not an email'])).status).toBe(400);
    expect((await share(call, id, Array.from({ length: 21 }, (_, i) => `t${i}@example.test`))).status).toBe(400);
    expect((await share(call, id, ['x@example.test'], { sub: 'other' })).status).toBe(404);
    expect((await share(call, id, ['x@example.test'], { sub: 'tester', groups: '' })).body.error).toBe('not_creator');
    expect((await share(call, id, ['x@example.test'], { sub: 'boss', groups: '[owners]' })).status).toBe(200);
  });

  it('shows a shared draft to its tester, invited or not, read-only and without the other testers', async () => {
    const { call, draftWith } = memory();
    const id = await draftWith(goodPack());
    await share(call, id, ['tester@example.test', 'friend@example.test']);

    const list = await call('GET /v1/drafts', { sub: 'tester', groups: '' });
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ creator: false, reviewer: false });
    expect(list.body.drafts).toEqual([expect.objectContaining({ id, shared: true })]);
    expect(list.body.drafts[0].testers).toBeUndefined();

    const one = await call('GET /v1/drafts/{id}', { sub: 'tester', groups: '', id });
    expect(one.status).toBe(200);
    expect(one.body.pack.title).toBe('Studio One');
    expect(one.body.draft).toMatchObject({ shared: true });
    expect(one.body.draft.testers).toBeUndefined();

    // Reading is all a tester may do.
    expect((await call('PUT /v1/drafts/{id}', { sub: 'tester', groups: '', id, body: { revision: 1, pack: {} } })).status).toBe(403);
    expect((await call('PUT /v1/drafts/{id}', { sub: 'tester', id, body: { revision: 1, pack: {} } })).status).toBe(404);
    expect((await share(call, id, ['tester@example.test'], { sub: 'tester' })).status).toBe(404);
    expect((await call('POST /v1/drafts/{id}/submit', { sub: 'tester', id, body: RIGHTS })).status).toBe(404);
    expect((await call('DELETE /v1/drafts/{id}', { sub: 'tester', id })).status).toBe(404);
  });

  it('lists a creator\'s own drafts first, then what others shared with them', async () => {
    const { call, draftWith } = memory();
    const theirs = await draftWith(goodPack(), 'other');
    await share(call, theirs, ['maker@example.test'], { sub: 'other' });
    const mine = await draftWith(goodPack());
    const list = await call('GET /v1/drafts');
    expect(list.body.creator).toBe(true);
    expect(list.body.drafts.map((d: { id: string; shared?: boolean }) => [d.id, !!d.shared])).toEqual([
      [mine, false],
      [theirs, true],
    ]);
  });

  it('shows nothing to an address that is not on the list, or not verified', async () => {
    const { call, draftWith, addresses } = memory();
    const id = await draftWith(goodPack());
    await share(call, id, ['tester@example.test']);
    expect((await call('GET /v1/drafts', { sub: 'other', groups: '' })).body.drafts).toEqual([]);
    expect((await call('GET /v1/drafts/{id}', { sub: 'other', groups: '', id })).status).toBe(404);
    addresses.stranger = null;
    expect((await call('GET /v1/drafts', { sub: 'stranger', groups: '' })).body.drafts).toEqual([]);
  });

  it('asks Cognito for a tester\'s address only when something is shared, and remembers it; a creator\'s once, to name their drafts', async () => {
    const { call, draftWith, asked, drafts } = memory();
    const id = await draftWith(goodPack());
    expect(asked).toEqual(['token-maker']);
    expect(drafts.get(id)!.ownerEmail).toBe('maker@example.test');
    await call('GET /v1/drafts', { sub: 'tester', groups: '' });
    expect(asked).toEqual(['token-maker']);
    await share(call, id, ['tester@example.test']);
    await call('GET /v1/drafts', { sub: 'tester', groups: '' });
    await call('GET /v1/drafts/{id}', { sub: 'tester', groups: '', id });
    expect(asked).toEqual(['token-maker', 'token-tester']);
  });

  it('shows admins whose draft it is; nobody else gets the address', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    delete drafts.get(id)!.ownerEmail; // made before addresses were recorded
    expect(((await call('GET /v1/drafts', { sub: 'boss', groups: '[owners]' })).body.drafts[0]).ownerEmail).toBeUndefined();
    // Its creator opening their list records it.
    expect(((await call('GET /v1/drafts')).body.drafts[0]).ownerEmail).toBeUndefined();
    expect(((await call('GET /v1/drafts', { sub: 'boss', groups: '[owners]' })).body.drafts[0]).ownerEmail).toBe('maker@example.test');
    expect(((await call('GET /v1/drafts', { sub: 'ed', groups: '[editors]' })).body.drafts)).toEqual([]);
  });

  it('gives admins each draft\'s creator account and campaign id (the Admin tab), and nobody else', async () => {
    const { call, draftWith } = memory();
    const pack = goodPack();
    await draftWith(pack);
    const asAdmin = (await call('GET /v1/drafts', { sub: 'boss', groups: '[owners]' })).body.drafts[0];
    expect([asAdmin.owner, asAdmin.campaignId]).toEqual(['maker', pack.id]);
    const own = (await call('GET /v1/drafts')).body.drafts[0];
    expect([own.owner, own.campaignId]).toEqual([undefined, undefined]);
  });

  it('takes a deleted account\'s address off every draft shared with it', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    await share(call, id, ['tester@example.test', 'friend@example.test']);
    expect((await call('DELETE /v1/me', { sub: 'tester', groups: '' })).status).toBe(204);
    expect(drafts.get(id)!.testers).toEqual(['friend@example.test']);
  });
});

describe('studio API: review', () => {
  it('submits only a draft with no problems', async () => {
    const { call, draftWith } = memory();
    const bad = await draftWith({ title: 'half done' });
    expect((await call('POST /v1/drafts/{id}/submit', { id: bad, body: RIGHTS })).body.error).toBe('has_problems');
    const good = await draftWith(goodPack());
    expect((await call('POST /v1/drafts/{id}/submit', { id: good, body: RIGHTS })).status).toBe(200);
    expect((await call('POST /v1/drafts/{id}/submit', { id: good, body: RIGHTS })).body.error).toBe('wrong_status');
  });

  it('submits only once the creator confirms they own the content or have the rights to publish it, and records it', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    const v = RIGHTS_STATEMENT_VERSION;
    for (const body of [undefined, {}, 'yes', { rights: { confirmed: false, version: v, aiArt: false } }, { rights: { confirmed: true, version: v + 1, aiArt: false } }, { rights: { confirmed: true, version: v - 1, aiArt: false } }, { rights: { confirmed: true, version: v } }, { rights: { confirmed: true, version: v, aiArt: 'no' } }]) {
      const res = await call('POST /v1/drafts/{id}/submit', { id, body });
      expect([res.status, res.body.error], JSON.stringify(body)).toEqual([400, 'rights_not_confirmed']);
    }
    expect(drafts.get(id)!.status).toBe('draft');
    expect(drafts.get(id)!.rights).toBeUndefined();
    const res = await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    expect(res.status).toBe(200);
    const rights = { version: RIGHTS_STATEMENT_VERSION, at: drafts.get(id)!.updated, aiArt: false };
    expect(drafts.get(id)).toMatchObject({ status: 'submitted', rights });
    expect(res.body.draft.rights).toEqual(rights);
    // Its creator and the owners see it; a tester doesn't.
    expect((await call('GET /v1/drafts/{id}', { sub: 'boss', groups: '[owners]', id })).body.draft.rights).toEqual(rights);
    await call('PUT /v1/drafts/{id}/testers', { id, body: { testers: ['tester@example.test'] } });
    const shared = await call('GET /v1/drafts/{id}', { sub: 'tester', groups: '', id });
    expect(shared.status).toBe(200);
    expect(shared.body.draft.rights).toBeUndefined();
  });

  it('records AI-generated art, which may only be published free', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    await call('POST /v1/drafts/{id}/submit', { id, body: { rights: { ...RIGHTS.rights, aiArt: true } } });
    expect(drafts.get(id)!.rights!.aiArt).toBe(true);
    expect(paidPublishProblem(drafts.get(id)!.rights)).toMatch(/AI-generated art/);
    expect(paidPublishProblem({ version: 2, at: 'x', aiArt: false })).toBeNull();
    // Sent before the question was asked: unknown, so free only too.
    expect(paidPublishProblem({ version: 1, at: 'x' })).toMatch(/never asked/);
    expect(paidPublishProblem(undefined)).toMatch(/never asked/);
  });

  it('lets admins approve sent drafts or send them back; nobody else may', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    const owner = { sub: 'boss', groups: '[owners]' };
    expect((await call('POST /v1/drafts/{id}/approve', { id, body: { revision: drafts.get(id)!.revision } })).body.error).toBe('not_owner');
    expect((await call('POST /v1/drafts/{id}/approve', { sub: 'ed', groups: '[editors]', id, body: { revision: drafts.get(id)!.revision } })).body.error).toBe('not_owner');
    // Not sent yet: there's nothing to approve.
    expect((await call('POST /v1/drafts/{id}/approve', { ...owner, id, body: { revision: drafts.get(id)!.revision } })).body.error).toBe('wrong_status');
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    expect((await call('GET /v1/drafts', owner)).body.drafts.map((d: { id: string; mine: boolean }) => [d.id, d.mine])).toEqual([[id, false]]);
    expect((await call('POST /v1/drafts/{id}/return', { ...owner, id, body: { note: 'Day 3 needs a picture.' } })).status).toBe(204);
    expect(drafts.get(id)).toMatchObject({ status: 'needs_fixes', note: 'Day 3 needs a picture.' });
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    expect((await call('POST /v1/drafts/{id}/approve', { ...owner, id, body: { revision: drafts.get(id)!.revision } })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('approved');
  });

  it('approves only the revision the admin saw', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    const owner = { sub: 'boss', groups: '[owners]' };
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    const seen = drafts.get(id)!.revision;
    // Its creator saves and sends it again while the admin is still reading.
    await call('PUT /v1/drafts/{id}', { id, body: { revision: seen, pack: { ...goodPack(), title: 'Not what you read' } } });
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    expect(await call('POST /v1/drafts/{id}/approve', { ...owner, id, body: { revision: seen } })).toMatchObject({ status: 409, body: { error: 'conflict' } });
    expect(drafts.get(id)!.status).toBe('submitted');
    // Without saying which (a page from before this): refused, not guessed.
    expect((await call('POST /v1/drafts/{id}/approve', { ...owner, id })).status).toBe(400);
    expect((await call('POST /v1/drafts/{id}/approve', { ...owner, id, body: { revision: seen + 1 } })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('approved');
  });

  it('keeps the pack that won when two saves race, and one stored pack per draft', async () => {
    const { call, draftWith, repo, packs, packOf } = memory();
    const id = await draftWith(goodPack());
    // Another tab's save lands between this one's check and its write.
    const real = repo.save;
    repo.save = async (...a) => {
      repo.save = real;
      expect((await call('PUT /v1/drafts/{id}', { id, body: { revision: 1, pack: { ...goodPack(), title: 'Winner' } } })).status).toBe(200);
      return real(...a);
    };
    expect((await call('PUT /v1/drafts/{id}', { id, body: { revision: 1, pack: { ...goodPack(), title: 'Loser' } } })).status).toBe(409);
    expect((await call('GET /v1/drafts/{id}', { id })).body.pack.title).toBe('Winner');
    expect(packOf(id)!.title).toBe('Winner');
    expect(packs.size).toBe(1);
    await call('DELETE /v1/drafts/{id}', { id });
    expect(packs.size).toBe(0);
  });

  it('reads and saves a draft stored before packs had names of their own', async () => {
    const { call, draftWith, drafts, packs, packOf } = memory();
    const id = await draftWith(goodPack());
    packs.set(id, packOf(id)!);
    packs.delete(`${id}/${drafts.get(id)!.packKey}`);
    delete drafts.get(id)!.packKey;
    expect((await call('GET /v1/drafts/{id}', { id })).body.pack.title).toBe('Studio One');
    expect((await call('PUT /v1/drafts/{id}', { id, body: { revision: 1, pack: { ...goodPack(), title: 'Saved again' } } })).status).toBe(200);
    expect([...packs.keys()]).toEqual([`${id}/${drafts.get(id)!.packKey}`]);
    expect(packOf(id)!.title).toBe('Saved again');
  });

  it('moves a sent draft to in review when an admin opens it, and approves or returns it from there', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    const owner = { sub: 'boss', groups: '[owners]' };
    // Not sent: nothing to review. Creators may not start a review.
    expect((await call('POST /v1/drafts/{id}/review', { ...owner, id })).body.error).toBe('wrong_status');
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    expect((await call('POST /v1/drafts/{id}/review', { id })).body.error).toBe('not_owner');
    expect((await call('POST /v1/drafts/{id}/review', { ...owner, id })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('in_review');
    // Opening it again changes nothing.
    expect((await call('POST /v1/drafts/{id}/review', { ...owner, id })).status).toBe(204);
    expect((await call('POST /v1/drafts/{id}/return', { ...owner, id, body: { note: 'Fix day 2.' } })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('needs_fixes');
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    await call('POST /v1/drafts/{id}/review', { ...owner, id });
    expect((await call('POST /v1/drafts/{id}/approve', { ...owner, id, body: { revision: drafts.get(id)!.revision } })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('approved');
  });

  it('keeps a draft sent back as needs fixes through saves, with its note, until it is sent again', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    await call('POST /v1/drafts/{id}/return', { sub: 'boss', groups: '[owners]', id, body: { note: 'Fix day 2.' } });
    await call('PUT /v1/drafts/{id}', { id, body: { revision: 1, pack: goodPack() } });
    expect(drafts.get(id)).toMatchObject({ status: 'needs_fixes', note: 'Fix day 2.' });
    expect((await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS })).status).toBe(200);
    expect(drafts.get(id)!.status).toBe('submitted');
  });

  it('records a publish and a take-down, admins only, and announces the owner', async () => {
    const { call, draftWith, drafts, announced } = memory();
    const id = await draftWith(goodPack());
    const owner = { sub: 'boss', groups: '[owners]' };
    const mark = { campaignId: 'studio-one', free: true };
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    // Not approved yet.
    expect((await call('POST /v1/drafts/{id}/published', { ...owner, id, body: mark })).body.error).toBe('wrong_status');
    await call('POST /v1/drafts/{id}/approve', { ...owner, id, body: { revision: drafts.get(id)!.revision } });
    expect((await call('POST /v1/drafts/{id}/published', { id, body: mark })).body.error).toBe('not_owner');
    expect((await call('POST /v1/drafts/{id}/published', { ...owner, id, body: { campaignId: 'Bad Id', free: true } })).status).toBe(400);
    const done = await call('POST /v1/drafts/{id}/published', { ...owner, id, body: mark });
    expect(done.status).toBe(200);
    expect(done.body.draft).toMatchObject({ status: 'published', published: { campaignId: 'studio-one', free: true } });
    expect(announced).toEqual([{ campaignId: 'studio-one', owner: 'maker' }]);
    // Its creator sees it published.
    expect((await call('GET /v1/drafts')).body.drafts[0]).toMatchObject({ status: 'published', published: { campaignId: 'studio-one' } });
    expect((await call('POST /v1/drafts/{id}/taken-down', { id, body: { down: true } })).body.error).toBe('not_owner');
    expect((await call('POST /v1/drafts/{id}/taken-down', { ...owner, id, body: { down: true } })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('taken_down');
    expect((await call('POST /v1/drafts/{id}/taken-down', { ...owner, id, body: { down: true } })).status).toBe(204);
    expect((await call('POST /v1/drafts/{id}/taken-down', { ...owner, id, body: { down: false } })).status).toBe(204);
    expect(drafts.get(id)!.status).toBe('published');
    // Writing a new version: a draft again, and the live one is still recorded.
    await call('PUT /v1/drafts/{id}', { id, body: { revision: 1, pack: goodPack() } });
    expect(drafts.get(id)).toMatchObject({ status: 'draft', published: { campaignId: 'studio-one' } });
    expect((await call('POST /v1/drafts/{id}/taken-down', { ...owner, id, body: { down: true } })).body.error).toBe('wrong_status');
  });

  it('sends a published campaign on to the next stage (admins, dev only), recording it', async () => {
    const sent: Promotion[] = [];
    const promote = { from: 'dev' as const, to: 'prod' as const, assetsUrl: 'https://img.dev.example', packUrl: async (d: PackRef) => `https://signed.example/${d.id}`, send: async (p: Promotion) => void sent.push(p) };
    const { call, draftWith, drafts } = memory({ promote });
    const id = await draftWith(goodPack());
    const owner = { sub: 'boss', groups: '[owners]' };
    expect((await call('GET /v1/drafts', owner)).body.promoteTo).toBe('prod');
    expect((await call('GET /v1/drafts')).body.promoteTo).toBeUndefined();
    // Only once it's published here, and only by an admin.
    expect((await call('POST /v1/drafts/{id}/promote', { ...owner, id })).body.error).toBe('wrong_status');
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    await call('POST /v1/drafts/{id}/approve', { ...owner, id, body: { revision: drafts.get(id)!.revision } });
    await call('POST /v1/drafts/{id}/published', { ...owner, id, body: { campaignId: 'studio-one', free: true } });
    expect((await call('POST /v1/drafts/{id}/promote', { id })).body.error).toBe('not_owner');
    const out = await call('POST /v1/drafts/{id}/promote', { ...owner, id });
    expect(out.status).toBe(200);
    expect(out.body.draft.sentTo).toEqual({ stage: 'prod', at: '2026-12-12T12:00:00.000Z', by: 'boss@example.test' });
    expect(sent).toEqual([
      expect.objectContaining({ from: 'dev', to: 'prod', draftId: id, campaignId: 'studio-one', ownerEmail: 'maker@example.test', by: 'boss@example.test', packUrl: `https://signed.example/${id}`, assetsUrl: 'https://img.dev.example', rights: expect.objectContaining({ aiArt: false }) }),
    ]);
    expect(drafts.get(id)!.sentTo?.stage).toBe('prod');
    // A stage that sends nothing on has no such route.
    const plain = memory();
    expect((await plain.call('POST /v1/drafts/{id}/promote', { ...owner, id: 'x'.repeat(22) })).status).toBe(404);
  });

  it('takes a campaign sent on: ready to publish, its pictures copied, its creator found by email or later', async () => {
    const m = memory();
    const img = webp();
    const pack = goodPack();
    pack.packFormat = 5;
    pack.pages[0].image = { key: `img/${img.hash}.webp`, alt: 'A view' };
    const files: Record<string, Uint8Array | null> = { 'https://signed.example/p1': new TextEncoder().encode(JSON.stringify(pack)), [`https://img.dev.example/img/${img.hash}.webp`]: Buffer.from(img.data, 'base64') };
    let n = 0;
    const deps = { repo: m.repo, store: m.store, stage: 'prod' as const, fetchBytes: async (u: string) => files[u] ?? null, now: () => new Date('2026-12-21T12:00:00Z'), newId: () => `copy${String(++n).padStart(18, '0')}` };
    const p: Promotion = { from: 'dev', to: 'prod', draftId: 'd'.repeat(22), campaignId: 'studio-one', title: 'Studio One', ownerEmail: 'Maker@Example.test', by: 'boss@example.test', rights: { confirmed: true, version: RIGHTS_STATEMENT_VERSION, at: 'x', aiArt: false } as never, packUrl: 'https://signed.example/p1', assetsUrl: 'https://img.dev.example/', at: '2026-12-21T11:00:00Z' };
    expect(await receivePromotion({ ...p, to: 'dev' }, deps)).toMatchObject({ outcome: 'refused' });
    const added = await receivePromotion(p, deps);
    expect(added).toMatchObject({ outcome: 'added', problems: 0 });
    const row = m.drafts.get((added as { draftId: string }).draftId)!;
    expect(row).toMatchObject({ status: 'approved', owner: 'pending:maker@example.test', ownerEmail: 'maker@example.test', campaignId: 'studio-one', sentFrom: { stage: 'dev', by: 'boss@example.test' }, rights: { aiArt: false } });
    expect(m.put).toEqual([`img/${img.hash}.webp`]);
    // The creator signs in here: it's theirs.
    expect((await m.call('GET /v1/drafts')).body.drafts.map((d: { id: string }) => d.id)).toContain(row.id);
    expect(m.drafts.get(row.id)!.owner).toBe('maker');
    // Sent again: the copy is replaced (still theirs), not duplicated.
    expect(await receivePromotion(p, deps)).toMatchObject({ outcome: 'replaced', draftId: row.id });
    expect(m.drafts.get(row.id)).toMatchObject({ owner: 'maker', status: 'approved', revision: 1 });
    expect([...m.drafts.values()].filter((d) => d.campaignId === 'studio-one')).toHaveLength(1);
    // A missing picture refuses it; a draft written here is never replaced by a copy.
    const other = memory();
    const deps2 = { ...deps, repo: other.repo, store: other.store };
    expect(await receivePromotion(p, { ...deps2, fetchBytes: async (u: string) => (u.includes('/img/') ? null : files[u]!) })).toMatchObject({ outcome: 'refused', reason: expect.stringContaining('pictures') });
    await other.draftWith(goodPack());
    expect(await receivePromotion(p, deps2)).toMatchObject({ outcome: 'refused', reason: expect.stringContaining('written here') });
  });

  it("counts the Bookshop cover among a pack's pictures, so it's checked and copied when sent on", () => {
    const h = 'e'.repeat(64);
    expect(packImages({ pages: [], theme: { cover: { key: `img/${h}.webp`, alt: 'Cover' } } })).toEqual([{ path: 'theme.0', hash: h }]);
    expect(packImages({ pages: [], theme: {} })).toEqual([]);
  });

  it("counts a page's other pictures too", () => {
    const [a, b] = ['a'.repeat(64), 'b'.repeat(64)];
    expect(packImages({ pages: [{ image: { key: `img/${a}.webp` }, imageIf: [{ if: 'x', key: `img/${b}.webp` }] }] })).toEqual([{ path: 'pages.0', hash: a }, { path: 'pages.0.imageIf.0', hash: b }]);
  });

  it("counts friends' pictures too", () => {
    const h = 'd'.repeat(64);
    expect(packImages({ pages: [], content: { friends: [{ id: 'a', image: { key: `img/${h}.webp`, alt: 'A' } }] } })).toEqual([{ path: 'content.friends.0', hash: h }]);
  });

  it('tells dev what prod did, and dev records it on the latest send only', async () => {
    const p = { from: 'dev', to: 'prod', draftId: 'd'.repeat(22), campaignId: 'studio-one', at: '2026-12-21T11:00:00Z' } as Promotion;
    expect(promotionResult(p, { outcome: 'added', draftId: 'x', problems: 0 }, 'now')).toEqual({ from: 'prod', to: 'dev', draftId: p.draftId, campaignId: 'studio-one', sentAt: p.at, result: 'ready', reason: null, at: 'now' });
    expect(promotionResult(p, { outcome: 'replaced', draftId: 'x', problems: 2 }, 'now')).toMatchObject({ result: 'needs_fixes', reason: '2 problems to fix on prod' });
    expect(promotionResult(p, { outcome: 'refused', reason: 'a draft of studio-one was written here' }, 'now')).toMatchObject({ result: 'refused', reason: 'a draft of studio-one was written here' });

    const m = memory();
    const id = await m.draftWith(goodPack());
    await m.repo.setSent(id, 'sentTo', { stage: 'prod', at: 'second', by: 'boss@example.test' });
    const r = { from: 'prod', to: 'dev', draftId: id, campaignId: 'studio-one', reason: 'nope', at: 'later' } as const;
    // A result for an earlier send changes nothing; one for this send is recorded; a later ready clears the reason.
    expect(await recordPromotionResult({ ...r, sentAt: 'first', result: 'refused' }, m.repo)).toBe(false);
    expect(m.drafts.get(id)!.sentTo).toEqual({ stage: 'prod', at: 'second', by: 'boss@example.test' });
    expect(await recordPromotionResult({ ...r, sentAt: 'second', result: 'refused' }, m.repo)).toBe(true);
    expect(m.drafts.get(id)!.sentTo).toEqual({ stage: 'prod', at: 'second', by: 'boss@example.test', result: 'refused', reason: 'nope' });
    expect(await recordPromotionResult({ ...r, sentAt: 'second', result: 'ready', reason: null }, m.repo)).toBe(true);
    expect(m.drafts.get(id)!.sentTo).toEqual({ stage: 'prod', at: 'second', by: 'boss@example.test', result: 'ready' });
    expect(await recordPromotionResult({ ...r, draftId: 'z'.repeat(22), sentAt: 'second', result: 'ready' }, m.repo)).toBe(false);
  });

  it('puts an approved draft back to draft when it is saved again', async () => {
    const { call, draftWith, drafts } = memory();
    const id = await draftWith(goodPack());
    await call('POST /v1/drafts/{id}/submit', { id, body: RIGHTS });
    await call('POST /v1/drafts/{id}/approve', { sub: 'boss', groups: '[owners]', id, body: { revision: drafts.get(id)!.revision } });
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

  it('announces the new owner of each published campaign that moved', async () => {
    const { draftWith, repo, drafts } = memory();
    const a = await draftWith(goodPack(), 'google-acct');
    await draftWith(goodPack(), 'google-acct');
    drafts.get(a)!.published = { campaignId: 'studio-one', at: 'x', free: true };
    const said: unknown[] = [];
    await makeMerge(repo, async (d) => void said.push(d))({ detail: { from: 'google-acct', to: 'email-acct' } } as never);
    expect(said).toEqual([{ campaignId: 'studio-one', owner: 'email-acct' }]);
  });
});

describe('studio API: creator requests', () => {
  it('lets a signed-in player who is not a creator ask once, with the email from their account', async () => {
    const { call, requests } = memory();
    expect((await call('GET /v1/creator-requests/mine', { sub: 'other', groups: '' })).body).toEqual({ request: null });
    const sent = await call('POST /v1/creator-requests', { sub: 'other', groups: '', body: { message: '  I write  puzzles. ' } });
    expect(sent.status).toBe(201);
    expect(sent.body.request).toEqual({ status: 'pending', at: '2026-12-12T12:00:00.000Z' });
    expect(requests.get('other')).toMatchObject({ email: 'other@example.test', message: 'I write  puzzles.', status: 'pending' });
    // Asking again changes nothing.
    const again = await call('POST /v1/creator-requests', { sub: 'other', groups: '', body: { message: 'Please?' } });
    expect(again.status).toBe(200);
    expect(requests.get('other')!.message).toBe('I write  puzzles.');
    expect((await call('GET /v1/creator-requests/mine', { sub: 'other', groups: '' })).body.request.status).toBe('pending');
  });

  it('refuses creators, the signed out, accounts with no email, bad bodies and long notes', async () => {
    const { call, addresses } = memory();
    expect((await call('POST /v1/creator-requests', { body: {} })).body.error).toBe('already_creator');
    expect((await call('POST /v1/creator-requests', { sub: null, body: {} })).status).toBe(401);
    addresses.other = null;
    expect((await call('POST /v1/creator-requests', { sub: 'other', groups: '', body: {} })).body.error).toBe('no_email');
    expect((await call('POST /v1/creator-requests', { sub: 'tester', groups: '', body: { email: 'boss@example.test' } })).status).toBe(400);
    expect((await call('POST /v1/creator-requests', { sub: 'tester', groups: '', body: { message: 'x'.repeat(501) } })).status).toBe(400);
  });

  it('shows admins the pending requests, oldest first, and lets them approve or dismiss', async () => {
    const { call, requests } = memory();
    await call('POST /v1/creator-requests', { sub: 'other', groups: '', body: { message: 'Hi' } });
    await call('POST /v1/creator-requests', { sub: 'tester', groups: '', body: {} });
    expect((await call('GET /v1/admin/creator-requests')).status).toBe(403);
    expect((await call('PUT /v1/admin/creator-requests/{sub}', { who: 'other', body: { decision: 'approved' } })).status).toBe(403);
    const list = await call('GET /v1/admin/creator-requests', { sub: 'boss', groups: '[owners]' });
    expect(list.body.requests).toEqual([
      { sub: 'other', email: 'other@example.test', message: 'Hi', at: '2026-12-12T12:00:00.000Z' },
      { sub: 'tester', email: 'tester@example.test', at: '2026-12-12T12:00:00.000Z' },
    ]);
    expect((await call('PUT /v1/admin/creator-requests/{sub}', { sub: 'boss', groups: '[owners]', who: 'other', body: { decision: 'approved' } })).status).toBe(204);
    expect(requests.has('other')).toBe(false);
    expect((await call('PUT /v1/admin/creator-requests/{sub}', { sub: 'boss', groups: '[owners]', who: 'tester', body: { decision: 'dismissed' } })).status).toBe(204);
    // Dismissed: no note kept, gone from the list, and the player isn't asked again.
    expect(requests.get('tester')).toMatchObject({ status: 'dismissed', decided: '2026-12-12T12:00:00.000Z' });
    expect(requests.get('tester')!.message).toBeUndefined();
    expect((await call('GET /v1/admin/creator-requests', { sub: 'boss', groups: '[owners]' })).body.requests).toEqual([]);
    expect((await call('POST /v1/creator-requests', { sub: 'tester', groups: '', body: { message: 'Again' } })).body.request.status).toBe('dismissed');
    // Nothing left to decide, or a bad id.
    expect((await call('PUT /v1/admin/creator-requests/{sub}', { sub: 'boss', groups: '[owners]', who: 'tester', body: { decision: 'approved' } })).status).toBe(404);
    expect((await call('PUT /v1/admin/creator-requests/{sub}', { sub: 'boss', groups: '[owners]', who: 'a/b', body: { decision: 'approved' } })).status).toBe(400);
    expect((await call('PUT /v1/admin/creator-requests/{sub}', { sub: 'boss', groups: '[owners]', who: 'other', body: { decision: 'maybe' } })).status).toBe(400);
  });

  it('goes with the account, and follows a merged account', async () => {
    const { call, requests, repo } = memory();
    await call('POST /v1/creator-requests', { sub: 'other', groups: '', body: { message: 'Hi' } });
    expect((await call('DELETE /v1/me', { sub: 'other', groups: '' })).status).toBe(204);
    expect(requests.size).toBe(0);
    await repo.putRequest({ sub: 'google-acct', email: 'g@example.test', at: '2026-12-01T00:00:00Z', status: 'pending' });
    await makeMerge(repo)({ detail: { from: 'google-acct', to: 'email-acct' } } as never);
    expect([...requests.keys()]).toEqual(['email-acct']);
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
    // Built-in campaigns are checked against their live copy: without this, opening one fails with Access Denied.
    expect(iam).toContain('/builtin/*');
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
      'GET /v1/admin/creator-requests',
      'GET /v1/creator-requests/mine',
      'GET /v1/drafts',
      'GET /v1/drafts/{id}',
      'GET /v1/health',
      'POST /v1/creator-requests',
      'POST /v1/drafts',
      'POST /v1/drafts/{id}/approve',
      'POST /v1/drafts/{id}/promote',
      'POST /v1/drafts/{id}/published',
      'POST /v1/drafts/{id}/return',
      'POST /v1/drafts/{id}/review',
      'POST /v1/drafts/{id}/submit',
      'POST /v1/drafts/{id}/taken-down',
      'PUT /v1/admin/creator-requests/{sub}',
      'PUT /v1/drafts/{id}',
      'PUT /v1/drafts/{id}/testers',
      'PUT /v1/images/{hash}',
    ]);
    for (const r of routes) expect(r.AuthorizationType ?? 'NONE', r.RouteKey).toBe(r.RouteKey === 'GET /v1/health' ? 'NONE' : 'JWT');
  });

  it(`${stage === 'dev' ? 'sends published campaigns on to prod' : 'takes campaigns sent on from dev'} (CampaignPromoted)`, () => {
    const s = studio(stage);
    const env = byType(s, 'AWS::Lambda::Function').map(([, f]) => f.Properties!.Environment?.Variables ?? {});
    const rules = byType(s, 'AWS::Events::Rule').map(([, r]) => r.Properties!.EventPattern);
    const iam = JSON.stringify(byType(s, 'AWS::IAM::Policy').map(([, p]) => p.Properties!.PolicyDocument));
    if (stage === 'dev') {
      expect(env.some((v) => v.PROMOTE_TO === 'prod' && v.PROMOTE_BUS)).toBe(true);
      expect(JSON.stringify(s.json)).toContain('/gerdquest/prod/platform');
      expect(rules.some((r) => r['detail-type']?.includes('CampaignPromoted'))).toBe(false);
      // It hears back from prod.
      expect(rules.some((r) => r['detail-type']?.includes('CampaignPromotionResult') && r.source?.includes('gerdquest.studio'))).toBe(true);
    } else {
      expect(env.some((v) => v.PROMOTE_TO)).toBe(false);
      expect(rules.some((r) => r['detail-type']?.includes('CampaignPromoted') && r.source?.includes('gerdquest.studio'))).toBe(true);
      expect(rules.some((r) => r['detail-type']?.includes('CampaignPromotionResult'))).toBe(false);
      // It answers on dev's bus.
      expect(env.some((v) => v.RESULT_BUS)).toBe(true);
      expect(JSON.stringify(s.json)).toContain('/gerdquest/dev/platform');
    }
    expect(iam).toContain('events:PutEvents');
  });

  it('publishes its URLs, bucket and table through SSM', () => {
    const names = byType(studio(stage), 'AWS::SSM::Parameter').map(([, p]) => p.Properties!.Name);
    expect(names.sort()).toEqual([
      `/gerdquest/${stage}/studio/api-url`,
      `/gerdquest/${stage}/studio/assets-bucket`,
      `/gerdquest/${stage}/studio/assets-url`,
      `/gerdquest/${stage}/studio/drafts-bucket`,
      `/gerdquest/${stage}/studio/table`,
    ]);
  });

  it('has the three studio levels as user pool groups, and the creator page may sign in', () => {
    const groups = byType(identity(stage), 'AWS::Cognito::UserPoolGroup').map(([, g]) => g.Properties!.GroupName);
    expect(groups.sort()).toEqual(['creators', 'editors', 'owners']);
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
    const saved = await repo.save('d1', 0, { title: 'New', problems: 0, updated: '2026-12-12T01:00:00.000Z', status: 'draft', packKey: 'k1' });
    expect(saved).toMatchObject({ title: 'New', revision: 1, problems: 0, packKey: 'k1' });
    expect(await repo.save('d1', 0, { title: 'Stale', problems: 0, updated: 'x', status: 'draft', packKey: 'k2' })).toBe(false);
    expect(await repo.save('missing', 0, { title: 'x', problems: 0, updated: 'x', status: 'draft', packKey: 'k2' })).toBe(false);
  });

  it('points a draft at a new pack only at the revision given, without a new revision', async () => {
    expect(await repo.setPack('d1', 0, 'k3')).toBe(false);
    expect(await repo.setPack('d1', 1, 'k3')).toBe(true);
    expect(await repo.get('d1')).toMatchObject({ revision: 1, packKey: 'k3' });
  });

  it('moves status only from the allowed ones, with a note', async () => {
    // At a revision that has moved on: refused, whatever the status.
    expect(await repo.setStatus('d1', ['draft'], 'submitted', 'x', undefined, undefined, undefined, 0)).toBe(false);
    expect(await repo.setStatus('d1', ['submitted'], 'approved', 'x')).toBe(false);
    expect(await repo.setStatus('d1', ['draft'], 'submitted', 'x')).toBe(true);
    expect(await repo.setStatus('d1', ['submitted', 'approved'], 'draft', 'y', 'Fix day 2')).toBe(true);
    expect(await repo.get('d1')).toMatchObject({ status: 'draft', note: 'Fix day 2' });
    const rights = { version: 1, at: '2026-12-13T10:00:00.000Z' };
    expect(await repo.setStatus('d1', ['draft'], 'submitted', 'z', undefined, rights)).toBe(true);
    expect(await repo.get('d1')).toMatchObject({ status: 'submitted', rights });
    expect(await repo.setStatus('d1', ['submitted'], 'draft', 'z2', 'Again')).toBe(true);
    const published = { campaignId: 'studio-one', at: 'z3', free: true };
    expect(await repo.setStatus('d1', ['draft'], 'published', 'z3', undefined, undefined, published)).toBe(true);
    expect(await repo.get('d1')).toMatchObject({ status: 'published', published });
  });

  it('shares a draft without changing its revision, and unshares it', async () => {
    expect(await repo.setTesters('d1', ['a@example.test'])).toBe(true);
    expect(await repo.get('d1')).toMatchObject({ testers: ['a@example.test'], revision: 1 });
    expect(await repo.setTesters('d1', [])).toBe(true);
    expect((await repo.get('d1'))!.testers).toBeUndefined();
    expect(await repo.setTesters('missing', ['a@example.test'])).toBe(false);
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

// ADR 0011, phase 1: the game's own campaigns in the studio, editable by owners,
// with edits checked so players' saved runs keep working.
describe('built-in campaigns', () => {
  const builtIns = ALL_PACKS.filter((c) => !c.tutorial);
  const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
  const owner = { sub: 'boss', groups: '[owners]' };
  let n = 0;
  const seed = (m: ReturnType<typeof memory>) =>
    seedBuiltIns(builtIns, { repo: m.repo, store: m.store, now: () => new Date('2026-12-14T12:00:00Z'), newId: () => `seed${String(++n).padStart(18, '0')}` });

  it('seeding adds each one once (not the tutorial); running it again changes nothing', async () => {
    const m = memory();
    expect((await seed(m)).map((l) => l.outcome)).toEqual(builtIns.map(() => 'added'));
    expect([...m.drafts.values()].map((d) => d.builtIn).sort()).toEqual(builtIns.map((c) => c.id).sort());
    expect([...m.live.keys()]).not.toContain('tutorial');
    expect((await seed(m)).map((l) => l.outcome)).toEqual(builtIns.map(() => 'unchanged'));
    expect(m.drafts.size).toBe(builtIns.length);
    // Every seeded campaign passes the studio's checks as it is.
    for (const d of m.drafts.values()) expect(d.problems, d.builtIn).toBe(0);
  });

  it('owners see and edit them; creators never see them; they cannot be deleted', async () => {
    const m = memory();
    await seed(m);
    const list = (await m.call('GET /v1/drafts', owner)).body.drafts as { id: string; builtIn?: string }[];
    expect(list.filter((d) => d.builtIn).length).toBe(builtIns.length);
    expect(((await m.call('GET /v1/drafts')).body.drafts as unknown[]).length).toBe(0);
    const id = [...m.drafts.values()].find((d) => d.builtIn === 'santa')!.id;
    expect((await m.call('GET /v1/drafts/{id}', { id })).status).toBe(404);
    const pack = (await m.call('GET /v1/drafts/{id}', { ...owner, id })).body.pack;
    pack.pages[0].title = 'A new first title';
    const saved = await m.call('PUT /v1/drafts/{id}', { ...owner, id, body: { revision: 0, pack } });
    expect(saved.status).toBe(200);
    expect(saved.body.problemList).toEqual([]);
    expect((await m.call('PUT /v1/drafts/{id}', { id, body: { revision: 1, pack } })).status).toBe(404);
    expect((await m.call('DELETE /v1/drafts/{id}', { ...owner, id })).body.error).toBe('built_in');
    // A built-in draft counts against nobody's draft limit, and isn't up for review until it's sent.
    expect((await m.call('POST /v1/drafts', { ...owner, body: { title: 'Mine' } })).status).toBe(201);
  });

  it('studio:adopt gives them to an account; ones in the catalog become published; deleting the account hands them back', async () => {
    const m = memory();
    await seed(m);
    const santa = [...m.drafts.values()].find((d) => d.builtIn === 'santa')!;
    const thaw = [...m.drafts.values()].find((d) => d.builtIn === 'thaw')!;
    // An edited one stays a draft, with its live version recorded.
    Object.assign(thaw, { revision: 3 });
    const catalog = new Map([
      ['santa', { archived: false, free: true, updated: '2026-12-01T00:00:00.000Z' }],
      ['thaw', { archived: false, free: true, updated: '2026-12-02T00:00:00.000Z' }],
    ]);
    const me = { sub: 'boss', email: 'boss@example.test' };
    const dry = await adoptBuiltIns({ repo: m.repo, owner: me, catalog, announceOwner: async () => {}, apply: false });
    expect(dry.length).toBe(builtIns.length);
    expect(m.drafts.get(santa.id)!.owner).toBe('builtin');
    const said: unknown[] = [];
    const lines = await adoptBuiltIns({ repo: m.repo, owner: me, catalog, announceOwner: async (x) => void said.push(x), apply: true });
    expect(lines.find((l) => l.campaignId === 'santa')).toMatchObject({ from: 'draft', to: 'published', adopted: true, inCatalog: true });
    expect(lines.find((l) => l.campaignId === 'thaw')).toMatchObject({ from: 'draft', to: 'draft', inCatalog: true });
    expect(m.drafts.get(santa.id)).toMatchObject({ owner: 'boss', ownerEmail: 'boss@example.test', status: 'published', published: { campaignId: 'santa', free: true } });
    expect(m.drafts.get(thaw.id)).toMatchObject({ status: 'draft', published: { campaignId: 'thaw' } });
    // Bundled ones keep their status but are the account's.
    const verdant = [...m.drafts.values()].find((d) => d.builtIn === 'verdant')!;
    expect(verdant).toMatchObject({ owner: 'boss', status: 'draft' });
    expect(said).toContainEqual({ campaignId: 'verdant', owner: 'boss' });
    // Listed as theirs; still not deletable, and not counted against their draft limit.
    const list = (await m.call('GET /v1/drafts', owner)).body.drafts as { builtIn?: string; mine?: boolean }[];
    expect(list.filter((d) => d.builtIn).every((d) => d.mine)).toBe(true);
    expect((await m.call('DELETE /v1/drafts/{id}', { ...owner, id: santa.id })).body.error).toBe('built_in');
    // Again: nothing more to take.
    expect((await adoptBuiltIns({ repo: m.repo, owner: me, catalog, announceOwner: async () => {}, apply: false })).every((l) => !l.adopted)).toBe(true);
    // Deleting the account gives them back to the game, never deletes them.
    expect((await m.call('DELETE /v1/me', owner)).status).toBe(204);
    expect(m.drafts.get(santa.id)).toMatchObject({ owner: 'builtin', status: 'published' });
    expect(m.drafts.get(santa.id)!.ownerEmail).toBeUndefined();
    expect(m.drafts.size).toBe(builtIns.length);
  });

  it('an edit that would break saved runs is listed and cannot be sent', async () => {
    const m = memory();
    await seed(m);
    const id = [...m.drafts.values()].find((d) => d.builtIn === 'santa')!.id;
    const pack = (await m.call('GET /v1/drafts/{id}', { ...owner, id })).body.pack;
    pack.pages.pop();
    pack.content.items[0].id = 'renamed';
    const saved = await m.call('PUT /v1/drafts/{id}', { ...owner, id, body: { revision: 0, pack } });
    expect(saved.status).toBe(200);
    expect(saved.body.problemList.some((p: string) => p.startsWith('(saved runs)') && p.includes('never removed'))).toBe(true);
    expect(saved.body.problemList.some((p: string) => p.startsWith('content.items') && p.includes('keep the id'))).toBe(true);
    expect((await m.call('POST /v1/drafts/{id}/submit', { ...owner, id, body: RIGHTS })).body.error).toBe('has_problems');
  });

  it('re-seeding keeps an edited draft, and says when the repo changed under it', async () => {
    const m = memory();
    await seed(m);
    const id = [...m.drafts.values()].find((d) => d.builtIn === 'santa')!.id;
    const pack = (await m.call('GET /v1/drafts/{id}', { ...owner, id })).body.pack;
    pack.title = 'Edited in the studio';
    await m.call('PUT /v1/drafts/{id}', { ...owner, id, body: { revision: 0, pack } });
    expect((await seed(m)).find((l) => l.id === 'santa')!.outcome).toBe('kept edits');
    m.live.set('santa', { ...m.live.get('santa')!, title: 'older' });
    expect((await seed(m)).find((l) => l.id === 'santa')!.outcome).toBe('kept edits; the repo changed too');
    expect(m.packOf(id)!.title).toBe('Edited in the studio');
  });

  it('builtInProblems: words and new pages at the end are fine; moved pages and lost ids are not', () => {
    const c = copy(builtIns.find((x) => x.id === 'santa')!);
    const words = copy(c);
    words.pages[2]!.text = 'Different words';
    words.pages.push({ ...copy(words.pages[words.pages.length - 1]!), id: 'an-extra-page', month: 12, day: 31 });
    expect(builtInProblems(c, words)).toEqual([]);
    const gone = copy(c);
    gone.pages[1]!.id = 'renamed-page';
    gone.achievements = [];
    const problems = builtInProblems(c, gone);
    expect(problems.some((p) => p.startsWith('pages:'))).toBe(problems.length > 0);
    expect(problems.some((p) => p.startsWith('achievements:'))).toBe(!!c.achievements?.length);
    const moved = copy(c);
    moved.pages[0]!.day = (moved.pages[0]!.day ?? 1) + 40;
    expect(builtInProblems(c, moved).some((p) => p.includes('moved'))).toBe(true);
  });
});

// The access levels: creators < live editors < admins (`studioAccess`).
describe('studio access levels', () => {
  const admin = { sub: 'boss', groups: '[owners]' };
  const editor = { sub: 'ed', groups: '[editors]' };
  let n = 0;
  const seeded = async () => {
    const m = memory();
    await seedBuiltIns(ALL_PACKS.filter((c) => c.id === 'santa'), { repo: m.repo, store: m.store, now: () => new Date('2026-12-14T12:00:00Z'), newId: () => `lvl${String(++n).padStart(19, '0')}` });
    return { ...m, live: [...m.drafts.values()].find((d) => d.builtIn)!.id };
  };

  it('a live editor edits and sends live campaigns, but not other creators\' drafts, and approves nothing', async () => {
    const m = await seeded();
    const theirs = await m.draftWith(goodPack());
    const list = await m.call('GET /v1/drafts', editor);
    expect(list.body).toMatchObject({ reviewer: false, liveEditor: true, creator: true });
    expect(list.body.drafts.map((d: { id: string }) => d.id)).toEqual([m.live]);
    expect((await m.call('GET /v1/drafts/{id}', { ...editor, id: theirs })).status).toBe(404);
    const pack = (await m.call('GET /v1/drafts/{id}', { ...editor, id: m.live })).body.pack;
    pack.pages[0].title = 'Edited by a live editor';
    expect((await m.call('PUT /v1/drafts/{id}', { ...editor, id: m.live, body: { revision: 0, pack } })).status).toBe(200);
    expect((await m.call('POST /v1/drafts/{id}/submit', { ...editor, id: m.live, body: RIGHTS })).status).toBe(200);
    expect((await m.call('POST /v1/drafts/{id}/approve', { ...editor, id: m.live, body: { revision: m.drafts.get(m.live)!.revision } })).body.error).toBe('not_owner');
    expect((await m.call('DELETE /v1/drafts/{id}', { ...editor, id: m.live })).body.error).toBe('built_in');
    // They write campaigns of their own, too.
    expect((await m.call('POST /v1/drafts', { ...editor, body: { title: 'Mine' } })).status).toBe(201);
  });

  it('a plain creator never sees live campaigns', async () => {
    const m = await seeded();
    expect((await m.call('GET /v1/drafts')).body).toMatchObject({ drafts: [], liveEditor: false });
    expect((await m.call('GET /v1/drafts/{id}', { id: m.live })).status).toBe(404);
  });

  it('an admin may do everything: every draft, at any stage, to read, change, share or delete', async () => {
    const m = await seeded();
    const theirs = await m.draftWith(goodPack());
    const list = await m.call('GET /v1/drafts', admin);
    expect(list.body).toMatchObject({ reviewer: true, liveEditor: true, creator: true });
    expect(list.body.drafts.map((d: { id: string }) => d.id).sort()).toEqual([m.live, theirs].sort());
    // Someone else's draft, not sent: an admin may still open and change it.
    expect((await m.call('GET /v1/drafts/{id}', { ...admin, id: theirs })).status).toBe(200);
    const changed = { ...goodPack(), title: 'Fixed by an admin' };
    expect((await m.call('PUT /v1/drafts/{id}', { ...admin, id: theirs, body: { revision: 1, pack: changed } })).status).toBe(200);
    expect(m.drafts.get(theirs)!.title).toBe('Fixed by an admin');
    expect((await m.call('PUT /v1/drafts/{id}/testers', { ...admin, id: theirs, body: { testers: ['x@example.test'] } })).status).toBe(200);
    expect((await m.call('POST /v1/drafts/{id}/submit', { ...admin, id: theirs, body: RIGHTS })).status).toBe(200);
    expect((await m.call('POST /v1/drafts/{id}/approve', { ...admin, id: theirs, body: { revision: m.drafts.get(theirs)!.revision } })).status).toBe(204);
    expect((await m.call('DELETE /v1/drafts/{id}', { ...admin, id: theirs })).status).toBe(204);
    expect(m.drafts.has(theirs)).toBe(false);
    // Live campaigns stay: re-seeding is how one would come back, so none is deleted here.
    expect((await m.call('DELETE /v1/drafts/{id}', { ...admin, id: m.live })).body.error).toBe('built_in');
  });
});

// ADR 0011, decision 4: campaigns written as pack files come into the studio as the owner's drafts.
describe('importing a pack as a draft', () => {
  const me = { sub: 'boss', email: 'owner@example.com' };
  let n = 0;
  const deps = (m: ReturnType<typeof memory>, extra: { replace?: boolean } = {}) => ({
    repo: m.repo,
    store: m.store,
    owner: me,
    shipped: new Set(ALL_PACKS.map((p) => p.id)),
    now: () => new Date('2026-12-21T12:00:00Z'),
    newId: () => `imp${String(++n).padStart(19, '0')}`,
    ...extra,
  });

  it('adds it as the owner’s draft, checked, and the owner sees it in their list', async () => {
    const m = memory();
    const line = await importDraft(goodPack(), deps(m));
    expect(line).toMatchObject({ campaignId: 'studio-one', outcome: 'added', problems: [] });
    const row = m.drafts.get(line.draftId!)!;
    expect(row).toMatchObject({ owner: 'boss', ownerEmail: me.email, title: 'Studio One', status: 'draft', revision: 0, problems: 0, campaignId: 'studio-one' });
    expect(row.builtIn).toBeUndefined();
    expect(m.packOf(line.draftId!)).toEqual(goodPack());
    const list = (await m.call('GET /v1/drafts', { sub: 'boss' })).body.drafts as { id: string }[];
    expect(list.map((d) => d.id)).toContain(line.draftId);
  });

  it('stores a pack with problems too, and counts them (saving never fails on problems)', async () => {
    const m = memory();
    const line = await importDraft({ ...goodPack(), pages: [] }, deps(m));
    expect(line.outcome).toBe('added');
    expect(line.problems.length).toBeGreaterThan(0);
    expect(m.drafts.get(line.draftId!)!.problems).toBe(line.problems.length);
  });

  it('refuses a campaign the game ships with, and a second copy unless asked to replace it', async () => {
    const m = memory();
    expect((await importDraft({ ...goodPack(), id: 'santa' }, deps(m))).reason).toMatch(/ships with the game/);
    const first = await importDraft(goodPack(), deps(m));
    const again = await importDraft({ ...goodPack(), title: 'Studio One, again' }, deps(m));
    expect(again.outcome).toBe('refused');
    expect(again.reason).toMatch(/--replace/);
    const replaced = await importDraft({ ...goodPack(), title: 'Studio One, again' }, deps(m, { replace: true }));
    expect(replaced).toMatchObject({ outcome: 'replaced', draftId: first.draftId });
    expect(m.drafts.get(first.draftId!)).toMatchObject({ title: 'Studio One, again', revision: 1 });
    expect(m.drafts.size).toBe(1);
  });

  it('uploads the pictures a pack names from the files beside it, once, as the owner’s', async () => {
    const m = memory();
    const a = webp(1), b = webp(2);
    const files = new Map([a, b].map((x) => [x.hash, new Uint8Array(Buffer.from(x.data, 'base64'))]));
    const pack = { ...goodPack(), packFormat: 3 };
    pack.pages[0].image = { key: `img/${a.hash}.webp`, alt: 'A' };
    pack.pages[1].image = { key: `img/${b.hash}.webp`, alt: 'B' };
    await m.repo.addImage(b.hash, 'someone', 'earlier');
    const line = await importDraft(pack, { ...deps(m), readImage: (h) => files.get(h) ?? null });
    expect(line).toMatchObject({ outcome: 'added', uploaded: 1, problems: [] });
    expect(m.put).toEqual([`img/${a.hash}.webp`]);
    expect(m.images.has(a.hash)).toBe(true);
    // Importing again sends nothing more.
    const again = await importDraft(pack, { ...deps(m, { replace: true }), readImage: (h) => files.get(h) ?? null });
    expect(again).toMatchObject({ outcome: 'replaced', uploaded: 0 });
    expect(m.put).toHaveLength(1);
  });

  it('refuses, uploading nothing, when a picture is missing or fails the upload checks', async () => {
    const m = memory();
    const good = webp(1), big = webp(1024 * 1024);
    const notWebp = new Uint8Array(Buffer.from('not a picture'));
    const notWebpHash = createHash('sha256').update(notWebp).digest('hex');
    const files = new Map<string, Uint8Array>([
      [good.hash, new Uint8Array(Buffer.from(good.data, 'base64'))],
      [big.hash, new Uint8Array(Buffer.from(big.data, 'base64'))],
      [notWebpHash, notWebp],
      ['f'.repeat(64), new Uint8Array(Buffer.from(good.data, 'base64'))],
    ]);
    const pack = goodPack();
    const keys = [good.hash, big.hash, notWebpHash, 'f'.repeat(64), 'e'.repeat(64)];
    keys.forEach((h, i) => (pack.pages[i].image = { key: `img/${h}.webp`, alt: 'x' }));
    const line = await importDraft(pack, { ...deps(m), readImage: (h) => files.get(h) ?? null });
    expect(line.outcome).toBe('refused');
    const all = line.problems.join('\n');
    expect(all).toMatch(/over the 1048576-byte limit/);
    expect(all).toMatch(/not a WebP image/);
    expect(all).toMatch(/don't match its hash/);
    expect(all).toMatch(/no file e{64}\.webp beside the pack/);
    expect(m.put).toEqual([]);
    expect(m.drafts.size).toBe(0);
  });

  it('never replaces a draft that has been sent for review or approved', async () => {
    const m = memory();
    const first = await importDraft(goodPack(), deps(m));
    m.drafts.get(first.draftId!)!.status = 'submitted';
    const line = await importDraft(goodPack(), deps(m, { replace: true }));
    expect(line.outcome).toBe('refused');
    expect(line.reason).toMatch(/submitted/);
  });
});
