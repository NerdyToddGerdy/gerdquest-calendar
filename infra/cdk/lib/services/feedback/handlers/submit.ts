import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { bodyText } from '../../../shared/http.js';
import {
  FEEDBACK_DAILY_CAP,
  FEEDBACK_TTL_DAYS,
  feedbackCapKey,
  feedbackDayKey,
  feedbackSchema,
  looksAutomated,
  MAX_FEEDBACK_BYTES,
  type FeedbackItem,
} from '@gerdquest/api-types/feedback';

// POST /v1/feedback. Public and anonymous. This handler reads only the Origin
// header (to refuse other sites), never the caller's IP or user agent, and
// never logs the body: a refused request is answered with a bare status code.
//
// Against a flood: API Gateway throttles the whole API; anything bigger than
// MAX_FEEDBACK_BYTES or off-schema is refused; bots that fill the hidden field
// or send too fast get a 204 but nothing is kept; and the whole form stops
// accepting at FEEDBACK_DAILY_CAP messages a day (429), so storage and the
// owner's reading stay bounded whatever happens.

type Result = APIGatewayProxyResultV2;
const status = (statusCode: number): Result => ({ statusCode });

export interface FeedbackStore {
  /** Count one more message today; false once the day's cap is reached. */
  takeSlot(pk: string, cap: number, ttl: number): Promise<boolean>;
  put(item: FeedbackItem): Promise<void>;
}

export function feedbackStore(doc: DynamoDBDocumentClient, table: string): FeedbackStore {
  return {
    async takeSlot(pk, cap, ttl) {
      try {
        await doc.send(
          new UpdateCommand({
            TableName: table,
            Key: { pk, sk: '-' },
            UpdateExpression: 'ADD #n :one SET #ttl = :ttl',
            ConditionExpression: 'attribute_not_exists(#n) OR #n < :cap',
            ExpressionAttributeNames: { '#n': 'n', '#ttl': 'ttl' },
            ExpressionAttributeValues: { ':one': 1, ':cap': cap, ':ttl': ttl },
          }),
        );
        return true;
      } catch (e) {
        if (e instanceof ConditionalCheckFailedException) return false;
        throw e;
      }
    },
    async put(item) {
      await doc.send(new PutCommand({ TableName: table, Item: item }));
    },
  };
}

export interface HandlerOptions {
  origins: string[];
  now?: () => Date;
  /** A short random suffix so two messages in the same millisecond don't collide. */
  nonce?: () => string;
}

export function makeHandler(store: FeedbackStore, { origins, now = () => new Date(), nonce = () => Math.random().toString(36).slice(2, 8) }: HandlerOptions) {
  return async function handler(event: Pick<APIGatewayProxyEventV2, 'body' | 'isBase64Encoded' | 'headers'>): Promise<Result> {
    if (!origins.includes(event.headers?.origin ?? '')) return status(403);
    const text = bodyText(event);
    if (Buffer.byteLength(text) > MAX_FEEDBACK_BYTES) return status(413);
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return status(400);
    }
    const parsed = feedbackSchema.safeParse(raw);
    if (!parsed.success) return status(400);
    const f = parsed.data;
    // Looks sent, so a bot learns nothing; nothing is kept.
    if (looksAutomated(f)) return status(204);

    const t = now();
    const day = t.toISOString().slice(0, 10);
    const ttl = Math.floor(t.getTime() / 1000) + FEEDBACK_TTL_DAYS * 86_400;
    if (!(await store.takeSlot(feedbackCapKey(day), FEEDBACK_DAILY_CAP, ttl))) return status(429);
    await store.put({
      pk: feedbackDayKey(day),
      sk: `${t.toISOString()}#${nonce()}`,
      kind: f.kind,
      message: f.message,
      ...(f.email ? { email: f.email, contactOk: f.contactOk === true } : {}),
      version: f.version,
      at: t.toISOString(),
      ttl,
    });
    return status(204);
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

/** Lambda entry point: one client per container, reused across requests. */
export async function handler(event: APIGatewayProxyEventV2): Promise<Result> {
  live ??= makeHandler(feedbackStore(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!), {
    origins: process.env.ALLOWED_ORIGINS!.split(','),
  });
  return live(event);
}
