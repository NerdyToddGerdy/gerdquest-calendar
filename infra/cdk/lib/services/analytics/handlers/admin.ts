import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { dayKey, statsQuerySchema, type CampaignStatsResponse } from '@gerdquest/api-types/analytics';
import { studioAccess } from '@gerdquest/api-types/studio';
import { queryAll } from '../../../shared/dynamo.js';
import { groupsOf } from '../../../shared/groups.js';
import { responses, type Result } from '../../../shared/http.js';
import { campaignRows } from '../stats.js';
import { OWNER_SK_PREFIX, OWNERS_PK } from '../owners.js';

// Campaign totals for the creator page, read-only (a separate function from
// the public counter, so that one stays write-only):
//
//   GET /v1/admin/campaigns?days=N    (ADR 0012) every campaign: admins only
//                                     (the `owners` group in the verified token).
//   GET /v1/creator/campaigns?days=N  (ADR 0013) the caller's own published
//                                     campaigns: creators, by the owners the
//                                     studio announced (CampaignOwnerSet).
//
// Each campaign also carries `daily`: its pages played per day, oldest first.

type Event = APIGatewayProxyEventV2WithJWTAuthorizer;

// The numbers change slowly and belong to the admin: their browser may keep them a few minutes.
const { json, fail } = responses<'unauthorized' | 'forbidden' | 'not_found'>({ 'cache-control': 'private, max-age=300' });

/** One day's counters: counter key → count. */
export type DayCounters = (day: string) => Promise<Map<string, number>>;

export function dynamoDayCounters(doc: DynamoDBDocumentClient, table: string): DayCounters {
  return async (day) => {
    const { items } = await queryAll(doc, table, dayKey(day));
    return new Map(items.map((i) => [String(i.sk), Number(i.n)]));
  };
}

/** The campaign ids an account owns (from CampaignOwnerSet). */
export type OwnedBy = (sub: string) => Promise<Set<string>>;

export function dynamoOwnedBy(doc: DynamoDBDocumentClient, table: string): OwnedBy {
  return async (sub) => {
    const { items } = await queryAll(doc, table, OWNERS_PK, { prefix: OWNER_SK_PREFIX });
    return new Set(items.filter((i) => i.owner === sub).map((i) => String(i.sk).slice(OWNER_SK_PREFIX.length)));
  };
}

/** Each campaign's totals over `days` UTC days ending today, with its pages per day; days are read a few at a time. */
export async function campaignStats(read: DayCounters, days: number, now: Date, only?: Set<string>): Promise<CampaignStatsResponse> {
  // Oldest first, so `daily` reads left to right.
  const dates = Array.from({ length: days }, (_, i) => new Date(now.getTime() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10));
  const totals = new Map<string, number>();
  const daily = new Map<string, number[]>();
  for (let i = 0; i < dates.length; i += 50) {
    const read50 = await Promise.all(dates.slice(i, i + 50).map(read));
    read50.forEach((day, j) => {
      for (const [k, n] of day) {
        totals.set(k, (totals.get(k) ?? 0) + n);
        const [event, campaign] = k.split('#');
        if (event !== 'page_completed' || !campaign) continue;
        let series = daily.get(campaign);
        if (!series) daily.set(campaign, (series = new Array<number>(days).fill(0)));
        series[i + j] += n;
      }
    });
  }
  const rows = campaignRows(totals).filter((r) => !only || only.has(r.campaign));
  return { days, campaigns: rows.map((r) => ({ ...r, daily: daily.get(r.campaign) ?? new Array<number>(days).fill(0) })) };
}

export function makeHandler(read: DayCounters, ownedBy: OwnedBy, now: () => Date = () => new Date()) {
  return async function handler(event: Event): Promise<Result> {
    const sub = event.requestContext.authorizer?.jwt?.claims?.sub;
    if (!sub) return fail(401, 'unauthorized');
    const access = studioAccess(groupsOf(event));
    const mine = event.routeKey === 'GET /v1/creator/campaigns';
    if (!mine && event.routeKey !== 'GET /v1/admin/campaigns') return fail(404, 'not_found');
    if (!(mine ? access.creator : access.admin)) return fail(403, 'forbidden');
    const q = statsQuerySchema.safeParse(event.queryStringParameters ?? {});
    if (!q.success) return fail(400, 'bad_request', 'days must be 1–365');
    return json(200, await campaignStats(read, q.data.days, now(), mine ? await ownedBy(String(sub)) : undefined));
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: Event): Promise<Result> {
  if (!live) {
    const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
    live = makeHandler(dynamoDayCounters(doc, process.env.TABLE_NAME!), dynamoOwnedBy(doc, process.env.TABLE_NAME!));
  }
  return live(event);
}
