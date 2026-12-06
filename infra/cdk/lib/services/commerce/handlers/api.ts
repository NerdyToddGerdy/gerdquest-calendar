import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { addDays } from '@questender/engine/calendar';
import { startDateOptions, unlockedThrough } from '@questender/engine/campaign';
import { releasePack } from '@questender/engine/packRelease';
import type { CampaignEntry } from '@questender/engine/types';
import {
  campaignIdSchema,
  MAX_RUNS_PER_CAMPAIGN,
  pagesQuerySchema,
  registerRunSchema,
  type ErrorResponse,
  type LibraryResponse,
  type RunResponse,
} from '@gerdquest/api-types/commerce';
import { commerceRepository, type CatalogRow, type CommerceRepository } from '../repository.js';
import { s3PackStore, type PackStore } from '../packStore.js';

// Commerce API (#3), step 2: date release. The rule: a browser is never sent
// more of a paid campaign than the pages its run has unlocked, and only if the
// player may play it (owns it, or it's free).
//
// - The player is the JWT `sub`, nothing else.
// - A run's start date is fixed by the server when the run starts, and must be
//   one the app would offer that day (startDateOptions), so it can't be
//   backdated to unlock more pages.
// - "Today" is the date in the player's time zone (IANA name, checked by Intl).
//   A player who lies about their zone gains at most the hours between zones.

type Event = APIGatewayProxyEventV2WithJWTAuthorizer;
type Result = APIGatewayProxyResultV2;

const json = (statusCode: number, body: unknown): Result => ({
  statusCode,
  // Released pages are per player and per day: never cached by anything in between.
  headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
  body: JSON.stringify(body),
});
const fail = (statusCode: number, error: ErrorResponse['error'], detail?: string) => json(statusCode, detail ? { error, detail } : { error });

/** Today's date (YYYY-MM-DD) in an IANA time zone, or null for a zone Intl doesn't know. */
export function todayIn(tz: string, now: Date): string | null {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return null;
  }
}

export interface Deps {
  repo: CommerceRepository;
  packs: PackStore;
  now?: () => Date;
}

export function makeHandler({ repo, packs, now = () => new Date() }: Deps) {
  /** The catalog row, if this player may play it. */
  async function playable(sub: string, campaignId: string): Promise<{ row: CatalogRow } | { result: Result }> {
    const row = await repo.getCatalog(campaignId);
    if (!row) return { result: fail(404, 'not_found') };
    if (!row.free && !(await repo.owns(sub, campaignId))) return { result: fail(403, 'not_owned') };
    return { row };
  }

  async function route(event: Event, sub: string): Promise<Result> {
    let campaignId = '';
    if (event.pathParameters?.campaignId !== undefined) {
      const id = campaignIdSchema.safeParse(event.pathParameters.campaignId);
      if (!id.success) return fail(400, 'bad_request', 'bad campaign id');
      campaignId = id.data;
    }

    switch (event.routeKey) {
      case 'GET /v1/library': {
        const rows = await repo.listCatalog();
        const campaigns: LibraryResponse['campaigns'] = [];
        for (const r of rows) {
          if (r.free) campaigns.push({ entry: r.entry, version: r.version, access: 'free' });
          else if (await repo.owns(sub, r.campaignId)) campaigns.push({ entry: r.entry, version: r.version, access: 'owned' });
        }
        return json(200, { campaigns } satisfies LibraryResponse);
      }

      case 'POST /v1/packs/{campaignId}/runs': {
        let raw: unknown;
        try {
          raw = JSON.parse(event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body) : '');
        } catch {
          return fail(400, 'bad_request', 'body is not JSON');
        }
        const body = registerRunSchema.safeParse(raw);
        if (!body.success) return fail(400, 'bad_request', body.error.issues[0]?.message);
        const { startDate, tz } = body.data;
        const today = todayIn(tz, now());
        if (!today) return fail(400, 'bad_request', 'unknown time zone');
        const ok = await playable(sub, campaignId);
        if ('result' in ok) return ok.result;
        if (await repo.hasRun(sub, campaignId, startDate)) return json(200, { campaignId, startDate, created: false } satisfies RunResponse);
        // The start dates the app offers today (or yesterday, for a start made just before midnight).
        const pack = await packs.get(campaignId, ok.row.version);
        const entry = pack as CampaignEntry;
        const offered = new Set([...startDateOptions(entry, today), ...startDateOptions(entry, addDays(today, -1))]);
        if (!offered.has(startDate)) return fail(422, 'bad_start', `start dates offered today: ${[...offered].sort().join(', ') || 'none'}`);
        if ((await repo.countRuns(sub, campaignId)) >= MAX_RUNS_PER_CAMPAIGN) return fail(429, 'too_many_runs');
        const created = await repo.addRun(sub, campaignId, startDate);
        return json(created ? 201 : 200, { campaignId, startDate, created } satisfies RunResponse);
      }

      case 'GET /v1/packs/{campaignId}/pages': {
        const q = pagesQuerySchema.safeParse(event.queryStringParameters ?? {});
        if (!q.success) return fail(400, 'bad_request', 'needs ?tz=<time zone>, and start=YYYY-MM-DD for a run');
        const today = todayIn(q.data.tz, now());
        if (!today) return fail(400, 'bad_request', 'unknown time zone');
        const ok = await playable(sub, campaignId);
        if ('result' in ok) return ok.result;
        const { start } = q.data;
        if (start && !(await repo.hasRun(sub, campaignId, start))) return fail(404, 'no_run', 'start the run first');
        const pack = await packs.get(campaignId, ok.row.version);
        // No run yet: no pages, only what choosing a hero needs.
        return json(200, releasePack(pack, start ? unlockedThrough(pack, start, today) : -1));
      }

      case 'DELETE /v1/me':
        await repo.deleteUser(sub);
        return { statusCode: 204 };

      default:
        return fail(404, 'not_found');
    }
  }

  return async function handler(event: Event): Promise<Result> {
    if (event.routeKey === 'GET /v1/health') return json(200, { ok: true });
    const sub = event.requestContext.authorizer?.jwt?.claims?.sub;
    if (typeof sub !== 'string' || !sub) return fail(401, 'unauthorized');
    return route(event, sub);
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

/** Lambda entry point: real DynamoDB and S3, created once per container. */
export const handler = (event: Event): Promise<Result> => {
  live ??= makeHandler({
    repo: commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!),
    packs: s3PackStore(new S3Client({}), process.env.PACK_BUCKET!),
  });
  return live(event);
};
