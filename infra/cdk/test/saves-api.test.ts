import { CreateTableCommand, DeleteTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { emptyProgress } from '@questender/engine/progress';
import { makeHandler } from '../lib/services/saves/handlers/api.js';
import { makeHandler as makeMerge } from '../lib/services/saves/handlers/merge.js';
import { savesRepository } from '../lib/services/saves/repository.js';

// The saves API against DynamoDB Local (ADR 0004 "Isolation tests"). CI runs
// it as a service container; locally:
//   docker run --rm -p 8000:8000 amazon/dynamodb-local -jar DynamoDBLocal.jar -inMemory
//   DYNAMODB_ENDPOINT=http://localhost:8000 npm test
const endpoint = process.env.DYNAMODB_ENDPOINT;
const table = `saves-test-${process.pid}`;

const client = new DynamoDBClient({ endpoint, region: 'us-east-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } });
const repo = savesRepository(DynamoDBDocumentClient.from(client), table);
const handler = makeHandler(repo);
const merge = makeMerge(repo);
const merged = (from: string, to: string) => merge({ detail: { from, to, mergedAt: '2026-12-10T00:00:00Z' } } as Parameters<typeof merge>[0]);

type Call = { sub?: string; body?: unknown; ifMatch?: string; slotId?: string };
async function call(routeKey: string, { sub = 'user-a', body, ifMatch, slotId }: Call = {}) {
  const event = {
    routeKey,
    headers: ifMatch === undefined ? {} : { 'if-match': ifMatch },
    pathParameters: slotId === undefined ? undefined : { slotId },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    isBase64Encoded: false,
    requestContext: { authorizer: sub ? { jwt: { claims: { sub }, scopes: [] } } : undefined },
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
  const res = (await handler(event)) as APIGatewayProxyStructuredResultV2;
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : undefined, etag: res.headers?.etag };
}

const SLOT = 'verdant-2026-11-23';
const state = (extra: Record<string, unknown> = {}) => ({ version: 2, campaignId: 'verdant', startDate: '2026-11-23', jrnl: { v: 'x', t: [], n: [], e: [] }, dayIndex: 3, ...extra });
const putSlot = (ifMatch: string, opts: Partial<Call> & { s?: Record<string, unknown> } = {}) =>
  call('PUT /v1/slots/{slotId}', { slotId: SLOT, ifMatch, body: { heroName: 'Wren', updated: 1, state: opts.s ?? state() }, ...opts });

describe.skipIf(!endpoint)('saves API on DynamoDB Local', () => {
  beforeAll(async () => {
    await client.send(
      new CreateTableCommand({
        TableName: table,
        KeySchema: [
          { AttributeName: 'pk', KeyType: 'HASH' },
          { AttributeName: 'sk', KeyType: 'RANGE' },
        ],
        AttributeDefinitions: [
          { AttributeName: 'pk', AttributeType: 'S' },
          { AttributeName: 'sk', AttributeType: 'S' },
        ],
        BillingMode: 'PAY_PER_REQUEST',
      }),
    );
  });
  afterAll(() => client.send(new DeleteTableCommand({ TableName: table })));

  it('creates, lists, loads and updates a slot, with the rev as the ETag', async () => {
    expect((await putSlot('"0"')).status).toBe(200);
    const list = await call('GET /v1/slots');
    expect(list.body.slots).toEqual([{ slotId: SLOT, campaignId: 'verdant', startDate: '2026-11-23', heroName: 'Wren', updated: 1, rev: 1 }]);

    const got = await call('GET /v1/slots/{slotId}', { slotId: SLOT });
    expect(got.etag).toBe('"1"');
    expect(got.body.state).toEqual(state());

    const next = await putSlot('"1"', { s: state({ dayIndex: 4 }) });
    expect(next).toMatchObject({ status: 200, etag: '"2"', body: { rev: 2 } });
    expect((await call('GET /v1/slots/{slotId}', { slotId: SLOT })).body.state.dayIndex).toBe(4);
  });

  it('refuses a stale or missing rev, and says what the server has', async () => {
    const stale = await putSlot('"1"');
    expect(stale.status).toBe(412);
    expect(stale.body).toMatchObject({ error: 'conflict', rev: 2, meta: { slotId: SLOT, rev: 2 } });
    expect((await putSlot('"0"')).status).toBe(412);
    expect((await call('PUT /v1/slots/{slotId}', { slotId: SLOT, body: { heroName: 'W', updated: 1, state: state() } })).status).toBe(428);
  });

  it('never shows or changes one player’s data to another', async () => {
    const b = { sub: 'user-b' };
    expect((await call('GET /v1/slots', b)).body.slots).toEqual([]);
    expect((await call('GET /v1/slots/{slotId}', { ...b, slotId: SLOT })).status).toBe(404);
    expect((await call('DELETE /v1/slots/{slotId}', { ...b, slotId: SLOT })).status).toBe(404);
    // B creating "the same" slot makes B's own copy; A's is untouched.
    expect((await putSlot('"0"', b)).status).toBe(200);
    expect((await call('GET /v1/slots/{slotId}', { slotId: SLOT })).etag).toBe('"2"');
    // A body naming another user does nothing: the key comes from the token.
    await call('PUT /v1/calendar', { ...b, body: { entries: [{ id: 'e1', date: '2026-12-01', text: 'B note' }] } });
    expect((await call('GET /v1/calendar')).body.entries).toEqual([]);
    expect((await call('GET /v1/calendar', b)).body.entries).toHaveLength(1);
  });

  it('needs a verified sub for everything but health', async () => {
    expect((await call('GET /v1/health', { sub: '' })).status).toBe(200);
    for (const r of ['GET /v1/slots', 'GET /v1/calendar', 'PUT /v1/progress', 'GET /v1/settings']) {
      expect((await call(r, { sub: '' })).status, r).toBe(401);
    }
  });

  it('validates bodies, ids and sizes', async () => {
    expect((await putSlot('"0"', { slotId: 'other-2026-11-23' })).status).toBe(400);
    expect((await call('GET /v1/slots/{slotId}', { slotId: '../USER#x' })).status).toBe(400);
    expect((await call('PUT /v1/slots/{slotId}', { slotId: SLOT, ifMatch: '"2"', body: '{nope' })).status).toBe(400);
    expect((await putSlot('"2"', { s: state({ version: 1 }) })).status).toBe(400);
    expect((await putSlot('"2"', { s: state({ notes: 'x'.repeat(300 * 1024) }) })).status).toBe(413);
    expect((await call('PUT /v1/calendar', { body: { entries: [{ id: 'e', date: 'soon', text: '' }] } })).status).toBe(400);
    expect((await call('PUT /v1/settings', { body: { timezone: 'Mars/Olympus', prefs: {} } })).status).toBe(400);
  });

  it('stores calendar notes, settings and progress', async () => {
    const entries = [{ id: 'e1', date: '2026-12-01', text: 'Bring dice', time: '18:30' }];
    expect((await call('PUT /v1/calendar', { body: { entries } })).status).toBe(204);
    expect((await call('GET /v1/calendar')).body).toEqual({ entries });

    expect((await call('GET /v1/settings')).status).toBe(404);
    await call('PUT /v1/settings', { body: { timezone: 'America/Chicago', prefs: { sound: false, theme: 'parchment' } } });
    expect((await call('GET /v1/settings')).body).toEqual({ timezone: 'America/Chicago', prefs: { sound: false, theme: 'parchment' } });

    const progress = { version: 1, days: ['2026-11-29'], lastVisit: '2026-11-29', returnedOn: null, chests: [], achievements: [], marks: [], avatars: [] };
    expect((await call('PUT /v1/progress', { ifMatch: '"0"', body: { progress } })).etag).toBe('"1"');
    expect((await call('PUT /v1/progress', { ifMatch: '"0"', body: { progress } })).status).toBe(412);
    const got = await call('GET /v1/progress');
    expect(got).toMatchObject({ status: 200, etag: '"1"', body: { progress } });
  });

  it('deletes a slot, and can remove everything a player has', async () => {
    expect((await call('DELETE /v1/slots/{slotId}', { slotId: SLOT })).status).toBe(204);
    expect((await call('GET /v1/slots/{slotId}', { slotId: SLOT })).status).toBe(404);
    const repo = savesRepository(DynamoDBDocumentClient.from(client), table);
    expect(await repo.deleteEverything('user-a')).toBeGreaterThan(0);
    expect(await repo.getCalendar('user-a')).toEqual({ entries: [] });
    expect((await call('GET /v1/slots', { sub: 'user-b' })).body.slots).toHaveLength(1);
  });

  it('deletes the whole account’s data with DELETE /v1/me, and only that player’s', async () => {
    await call('PUT /v1/calendar', { sub: 'user-c', body: { entries: [{ id: 'c1', date: '2026-12-01', text: 'C note' }] } });
    expect((await call('DELETE /v1/me', { sub: 'user-b' })).status).toBe(204);
    expect((await call('GET /v1/slots', { sub: 'user-b' })).body.slots).toEqual([]);
    expect((await call('GET /v1/calendar', { sub: 'user-b' })).body.entries).toEqual([]);
    expect((await call('GET /v1/calendar', { sub: 'user-c' })).body.entries).toHaveLength(1);
    expect((await call('DELETE /v1/me', { sub: '' })).status).toBe(401);
  });

  describe('merging two accounts (AccountsMerged)', () => {
    const THAW = 'thaw-2027-02-01';
    const thaw = { version: 2, campaignId: 'thaw', startDate: '2027-02-01', jrnl: { v: 'x', t: [], n: [], e: [] }, dayIndex: 1 };
    const slotIn = (sub: string, s: Record<string, unknown>, slotId = SLOT) =>
      call('PUT /v1/slots/{slotId}', { sub, slotId, ifMatch: '"0"', body: { heroName: 'Wren', updated: 5, state: s } });
    const days = async (sub: string) => ((await repo.getProgress(sub))!.progress as { days: string[] }).days;

    it('keeps every run from both, the further one where they share a run, and unions progress and notes', async () => {
      await slotIn('m-email', state({ dayIndex: 3 }));
      await slotIn('m-google', state({ dayIndex: 9 }));
      await slotIn('m-google', thaw, THAW);
      await repo.putCalendar('m-email', { entries: [{ id: 'n1', date: '2026-12-01', text: 'Mine' }] });
      await repo.putCalendar('m-google', { entries: [{ id: 'n1', date: '2026-12-01', text: 'Mine' }, { id: 'n2', date: '2026-12-02', text: 'Theirs' }] });
      await repo.putProgress('m-email', { ...emptyProgress(), days: ['2026-12-01'] }, 0);
      await repo.putProgress('m-google', { ...emptyProgress(), days: ['2026-12-02'] }, 0);

      await merged('m-google', 'm-email');

      const slots = (await call('GET /v1/slots', { sub: 'm-email' })).body.slots as { slotId: string; rev: number }[];
      expect(slots.map((x) => x.slotId).sort()).toEqual([THAW, SLOT]);
      expect(slots.find((x) => x.slotId === SLOT)!.rev).toBe(2); // a new rev, so devices pull the merged copy
      expect(((await repo.getSlot('m-email', SLOT))!.state as { dayIndex: number }).dayIndex).toBe(9);
      expect((await repo.getCalendar('m-email')).entries.map((e) => e.id)).toEqual(['n1', 'n2']);
      expect(await days('m-email')).toEqual(['2026-12-01', '2026-12-02']);
      // Nothing is left under the merged account, and a redelivered event changes nothing.
      expect((await call('GET /v1/slots', { sub: 'm-google' })).body.slots).toEqual([]);
      expect(await repo.getProgress('m-google')).toBeNull();
      await merged('m-google', 'm-email');
      expect((await call('GET /v1/slots', { sub: 'm-email' })).body.slots).toHaveLength(2);
    });

    it('keeps the account’s own run when it is further along', async () => {
      await slotIn('k-email', state({ dayIndex: 7 }));
      await slotIn('k-google', state({ dayIndex: 2 }));
      await merged('k-google', 'k-email');
      expect(((await repo.getSlot('k-email', SLOT))!.state as { dayIndex: number }).dayIndex).toBe(7);
      expect((await call('GET /v1/slots', { sub: 'k-google' })).body.slots).toEqual([]);
    });

    it('a finished run beats one further along that is not', async () => {
      await slotIn('f-email', state({ dayIndex: 4, finished: true }));
      await slotIn('f-google', state({ dayIndex: 8 }));
      await merged('f-google', 'f-email');
      expect(((await repo.getSlot('f-email', SLOT))!.state as { finished?: boolean }).finished).toBe(true);
    });
  });
});

// Static isolation check (ADR 0004): no key may come from request input.
describe('saves repository source', () => {
  // mergeUser's `to` comes from identity's AccountsMerged event, never from a request.
  it('builds every partition key from the sub argument only', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../lib/services/saves/repository.ts', import.meta.url), 'utf8');
    for (const m of src.matchAll(/pk: ([^,}]+)/g)) expect(m[1].trim(), m[0]).toMatch(/^(pk\(sub\)|pk\(to\)|item\.pk)$/);
  });
});
