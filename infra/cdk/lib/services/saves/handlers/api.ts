import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import {
  MAX_PROGRESS_BYTES,
  MAX_SETTINGS_BYTES,
  MAX_SLOT_BYTES,
  putCalendarSchema,
  putProgressSchema,
  putSettingsSchema,
  putSlotSchema,
  slotIdFor,
  slotIdSchema,
  type ErrorResponse,
} from '@gerdquest/api-types/saves';
import { Conflict, savesRepository, type SavesRepository } from '../repository.js';

// Saves API (#2). One rule above all: the player comes only from the verified
// JWT `sub`, never from the path, query or body. Paths only name which of
// *their* items to touch, and the repository puts the sub in every key.

type Event = APIGatewayProxyEventV2WithJWTAuthorizer;
type Result = APIGatewayProxyResultV2;

const json = (statusCode: number, body: unknown, headers: Record<string, string> = {}): Result => ({
  statusCode,
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const fail = (statusCode: number, error: ErrorResponse['error'], detail?: string) => json(statusCode, detail ? { error, detail } : { error });
const etag = (rev: number) => ({ etag: `"${rev}"` });

/** The rev a write expects, from `If-Match: "<rev>"`; null when missing or malformed. */
function expectedRev(event: Event): number | null {
  const raw = event.headers?.['if-match'];
  const m = raw?.trim().match(/^(?:W\/)?"?(\d{1,9})"?$/);
  return m ? Number(m[1]) : null;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; result: Result };

/** The bit of a zod schema used here (kept structural so this package needs no zod of its own). */
interface Schema<T> {
  safeParse(raw: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
}

function parseBody<T>(event: Event, schema: Schema<T>, maxBytes: number): Parsed<T> {
  const text = event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body) : '';
  if (Buffer.byteLength(text) > maxBytes) return { ok: false, result: fail(413, 'too_large', `limit ${maxBytes} bytes`) };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, result: fail(400, 'bad_request', 'body is not JSON') };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, result: fail(400, 'bad_request', parsed.error.issues[0]?.message) };
  return { ok: true, value: parsed.data };
}

export function makeHandler(repo: SavesRepository) {
  async function route(event: Event, sub: string): Promise<Result> {
    const slotParam = event.pathParameters?.slotId;
    let slotId = '';
    if (slotParam !== undefined) {
      const id = slotIdSchema.safeParse(slotParam);
      if (!id.success) return fail(400, 'bad_request', 'bad slot id');
      slotId = id.data;
    }

    switch (event.routeKey) {
      case 'GET /v1/slots':
        return json(200, { slots: await repo.listSlots(sub) });

      case 'GET /v1/slots/{slotId}': {
        const slot = await repo.getSlot(sub, slotId);
        return slot ? json(200, slot, etag(slot.meta.rev)) : fail(404, 'not_found');
      }

      case 'PUT /v1/slots/{slotId}': {
        const expected = expectedRev(event);
        if (expected === null) return fail(428, 'rev_required', 'send If-Match: "<rev>", or "0" to create');
        const body = parseBody(event, putSlotSchema, MAX_SLOT_BYTES);
        if (!body.ok) return body.result;
        const { state, heroName, updated } = body.value;
        if (slotIdFor(state.campaignId, state.startDate) !== slotId) return fail(400, 'bad_request', 'slot id does not match the save');
        const rev = await repo.putSlot(sub, { slotId, campaignId: state.campaignId, startDate: state.startDate, heroName, updated }, state, expected);
        return json(200, { rev }, etag(rev));
      }

      case 'DELETE /v1/slots/{slotId}':
        return (await repo.deleteSlot(sub, slotId)) ? { statusCode: 204 } : fail(404, 'not_found');

      case 'GET /v1/calendar':
        return json(200, await repo.getCalendar(sub));

      case 'PUT /v1/calendar': {
        const body = parseBody(event, putCalendarSchema, MAX_SLOT_BYTES);
        if (!body.ok) return body.result;
        await repo.putCalendar(sub, body.value);
        return { statusCode: 204 };
      }

      case 'GET /v1/settings': {
        const settings = await repo.getSettings(sub);
        return settings ? json(200, settings) : fail(404, 'not_found');
      }

      case 'PUT /v1/settings': {
        const body = parseBody(event, putSettingsSchema, MAX_SETTINGS_BYTES);
        if (!body.ok) return body.result;
        await repo.putSettings(sub, body.value);
        return { statusCode: 204 };
      }

      case 'GET /v1/progress': {
        const progress = await repo.getProgress(sub);
        return progress ? json(200, { progress: progress.progress }, etag(progress.rev)) : fail(404, 'not_found');
      }

      case 'PUT /v1/progress': {
        const expected = expectedRev(event);
        if (expected === null) return fail(428, 'rev_required', 'send If-Match: "<rev>", or "0" to create');
        const body = parseBody(event, putProgressSchema, MAX_PROGRESS_BYTES);
        if (!body.ok) return body.result;
        const rev = await repo.putProgress(sub, body.value.progress, expected);
        return json(200, { rev }, etag(rev));
      }

      case 'DELETE /v1/me':
        // Account deletion (privacy page): everything this service keeps for
        // the player. The game then deletes the Cognito user itself.
        await repo.deleteEverything(sub);
        return { statusCode: 204 };

      default:
        // POST /v1/slots/{slotId}/pages: the append-only page records from
        // ADR 0004 "Cloud save shape", once whole-save writes prove too big.
        return fail(501, 'not_implemented', event.routeKey);
    }
  }

  return async function handler(event: Event): Promise<Result> {
    if (event.routeKey === 'GET /v1/health') return json(200, { ok: true, service: 'saves' });
    const sub = event.requestContext.authorizer?.jwt?.claims?.sub;
    if (typeof sub !== 'string' || sub.length === 0) return fail(401, 'unauthorized');
    try {
      return await route(event, sub);
    } catch (e) {
      if (e instanceof Conflict) return json(412, { error: 'conflict', rev: e.rev, ...(e.meta ? { meta: e.meta } : {}) }, etag(e.rev));
      throw e;
    }
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

/** Lambda entry point: one client per container, reused across requests. */
export async function handler(event: Event): Promise<Result> {
  live ??= makeHandler(savesRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
