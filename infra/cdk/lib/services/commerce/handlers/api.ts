import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { addDays } from '@questender/engine/calendar';
import { startDateOptions, unlockedThrough } from '@questender/engine/campaign';
import { releasePack } from '@questender/engine/packRelease';
import type { CampaignEntry } from '@questender/engine/types';
import {
  campaignIdSchema,
  MAX_RUNS_PER_CAMPAIGN,
  pagesQuerySchema,
  registerRunSchema,
  LISTING_FIELDS,
  MAX_PUBLISH_BYTES,
  archivePackSchema,
  publishPackSchema,
  type CatalogResponse,
  type PublishPackResponse,
  type PublishedResponse,
  type ErrorResponse,
  type LibraryResponse,
  type RunResponse,
} from '@gerdquest/api-types/commerce';
import { responses, subOf, type Result } from '../../../shared/http.js';
import { commerceRepository, type CatalogRow, type CommerceRepository } from '../repository.js';
import { s3PackStore, type PackStore } from '../packStore.js';
import { OWNERS_GROUP } from '@gerdquest/api-types/studio';
import { groupsOf } from '../../../shared/groups.js';
import { publishedList } from '../published.js';
import { publishCampaign, s3PackWriter, setArchived, type PackWriter } from '../publish.js';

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

// Released pages are per player and per day: never cached by anything in between.
const { json, fail, readBody } = responses<ErrorResponse['error']>({ 'cache-control': 'private, no-store' });

/** Today's date (YYYY-MM-DD) in an IANA time zone, or null for a zone Intl doesn't know. */
export function todayIn(tz: string, now: Date): string | null {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return null;
  }
}

/** How long a browser may reuse the public catalog (s): it changes only when a campaign is published or archived. */
export const CATALOG_MAX_AGE = 600;

/** A catalog entry cut down to what a Bookshop card shows. */
export function listingEntry(entry: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(LISTING_FIELDS.filter((k) => entry[k] !== undefined).map((k) => [k, entry[k]]));
}

export interface Deps {
  repo: CommerceRepository;
  packs: PackStore;
  /** Writes published packs (the admin routes). */
  writer?: PackWriter;
  now?: () => Date;
}

export function makeHandler({ repo, packs, writer, now = () => new Date() }: Deps) {
  /** Publishing and archiving (ADR 0012): the creator page's admins, checked here on every call. */
  async function admin(event: Event): Promise<Result> {
    if (!groupsOf(event).includes(OWNERS_GROUP)) return fail(403, 'forbidden');
    switch (event.routeKey) {
      case 'GET /v1/admin/packs':
        return json(200, { published: publishedList(await repo.listCatalog()) } satisfies PublishedResponse);
      case 'POST /v1/admin/packs': {
        if (!writer) return fail(404, 'not_found');
        const body = readBody(event, publishPackSchema, MAX_PUBLISH_BYTES);
        if (!body.ok) return body.result;
        const out = await publishCampaign({ repo, packs, writer, now: () => now().getTime() }, body.value.pack, body.value.free, { bundled: false });
        if (!out.ok) return json(422, { error: 'pack_problems', detail: out.problems[0], problems: out.problems } satisfies ErrorResponse);
        return json(200, { campaignId: out.campaign.id, version: out.version, previous: out.previous, archived: out.archived } satisfies PublishPackResponse);
      }
      case 'POST /v1/admin/packs/{campaignId}/archive': {
        const id = campaignIdSchema.safeParse(event.pathParameters?.campaignId);
        if (!id.success) return fail(400, 'bad_request', 'bad campaign id');
        const body = readBody(event, archivePackSchema, 256);
        if (!body.ok) return body.result;
        const out = await setArchived(repo, id.data, body.value.archived, () => now().getTime());
        return out ? json(200, { campaignId: id.data, ...out }) : fail(404, 'not_found', 'not published here');
      }
      default:
        return fail(404, 'not_found');
    }
  }

  /**
   * The catalog row, if this player may play it. An archived free campaign is
   * kept only for players with a run of it; a paid one stays with
   * whoever bought it, archived or not.
   */
  async function playable(sub: string, campaignId: string): Promise<{ row: CatalogRow } | { result: Result }> {
    const row = await repo.getCatalog(campaignId);
    if (!row) return { result: fail(404, 'not_found') };
    if (!row.free && !(await repo.owns(sub, campaignId))) return { result: fail(403, 'not_owned') };
    if (row.archived && row.free) {
      if ((await repo.countRuns(sub, campaignId)) === 0) return { result: fail(404, 'not_found') };
    }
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
          const archived = r.archived ? { archived: true } : {};
          if (r.free && (!r.archived || (await repo.countRuns(sub, r.campaignId)) > 0)) campaigns.push({ entry: r.entry, version: r.version, access: 'free', ...archived });
          else if (!r.free && (await repo.owns(sub, r.campaignId))) campaigns.push({ entry: r.entry, version: r.version, access: 'owned', ...archived });
        }
        return json(200, { campaigns } satisfies LibraryResponse);
      }

      case 'POST /v1/packs/{campaignId}/runs': {
        const body = readBody(event, registerRunSchema);
        if (!body.ok) return body.result;
        const { startDate, tz } = body.value;
        const today = todayIn(tz, now());
        if (!today) return fail(400, 'bad_request', 'unknown time zone');
        const ok = await playable(sub, campaignId);
        if ('result' in ok) return ok.result;
        if (await repo.hasRun(sub, campaignId, startDate)) return json(200, { campaignId, startDate, created: false } satisfies RunResponse);
        // An archived free campaign takes no new runs; whoever bought a paid one may still start it again.
        if (ok.row.archived && ok.row.free) return fail(410, 'archived', 'this campaign is no longer offered');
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
    // The Bookshop's list: public and the same for everyone, so browsers may keep it a while.
    if (event.routeKey === 'GET /v1/catalog') {
      const rows = (await repo.listCatalog()).filter((r) => !r.archived);
      const campaigns = rows.map((r) => ({ entry: listingEntry(r.entry), free: r.free, ...(r.cover ? { cover: r.cover } : {}) }));
      return json(200, { campaigns } satisfies CatalogResponse, { 'cache-control': `public, max-age=${CATALOG_MAX_AGE}` });
    }
    const sub = subOf(event);
    if (!sub) return fail(401, 'unauthorized');
    if (event.routeKey.includes(' /v1/admin/')) return admin(event);
    return route(event, sub);
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

/** Lambda entry point: real DynamoDB and S3, created once per container. */
export const handler = (event: Event): Promise<Result> => {
  if (!live) {
    const s3 = new S3Client({});
    live = makeHandler({
      repo: commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!),
      packs: s3PackStore(s3, process.env.PACK_BUCKET!),
      writer: s3PackWriter(s3, process.env.PACK_BUCKET!),
    });
  }
  return live(event);
};
