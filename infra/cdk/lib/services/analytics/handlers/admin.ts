import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { dayKey, statsQuerySchema, type CampaignStatsResponse } from '@gerdquest/api-types/analytics';
import { OWNERS_GROUP } from '@gerdquest/api-types/studio';
import { queryAll } from '../../../shared/dynamo.js';
import { groupsOf } from '../../../shared/groups.js';
import { responses, type Result } from '../../../shared/http.js';
import { campaignRows } from '../stats.js';

// GET /v1/admin/campaigns?days=N (ADR 0012): each campaign's summed counters,
// for the creator page's Admin tab. Admins only (the `owners` group in the
// verified access token). A separate function from the public counter, so
// the public one stays write-only: this one may only read.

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

/** Each campaign's totals over `days` UTC days ending today; days are read a few at a time. */
export async function campaignStats(read: DayCounters, days: number, now: Date): Promise<CampaignStatsResponse> {
  const dates = Array.from({ length: days }, (_, i) => new Date(now.getTime() - i * 86_400_000).toISOString().slice(0, 10));
  const totals = new Map<string, number>();
  for (let i = 0; i < dates.length; i += 50) {
    for (const day of await Promise.all(dates.slice(i, i + 50).map(read))) {
      for (const [k, n] of day) totals.set(k, (totals.get(k) ?? 0) + n);
    }
  }
  return { days, campaigns: campaignRows(totals) };
}

export function makeHandler(read: DayCounters, now: () => Date = () => new Date()) {
  return async function handler(event: Event): Promise<Result> {
    if (!event.requestContext.authorizer?.jwt?.claims?.sub) return fail(401, 'unauthorized');
    if (!groupsOf(event).includes(OWNERS_GROUP)) return fail(403, 'forbidden');
    if (event.routeKey !== 'GET /v1/admin/campaigns') return fail(404, 'not_found');
    const q = statsQuerySchema.safeParse(event.queryStringParameters ?? {});
    if (!q.success) return fail(400, 'bad_request', 'days must be 1–365');
    return json(200, await campaignStats(read, q.data.days, now()));
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: Event): Promise<Result> {
  live ??= makeHandler(dynamoDayCounters(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
