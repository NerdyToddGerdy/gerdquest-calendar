import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { analyticsEventSchema, counterKey, dayKey, EVENT_TTL_SECONDS, MAX_EVENT_BYTES } from '@gerdquest/api-types/analytics';

// POST /v1/events (#21). Public and anonymous. This handler never reads the
// caller's IP, user agent or headers, and never logs the body: a rejected
// request is answered with a bare status code.

type Result = APIGatewayProxyResultV2;
const status = (statusCode: number): Result => ({ statusCode });

export interface CounterStore {
  /** Add 1 to the counter at (pk, sk); the row expires at `ttl` (epoch seconds). */
  increment(pk: string, sk: string, ttl: number): Promise<void>;
}

export function counterStore(doc: DynamoDBDocumentClient, table: string): CounterStore {
  return {
    async increment(pk, sk, ttl) {
      await doc.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk, sk },
          UpdateExpression: 'ADD #n :one SET #ttl = :ttl',
          ExpressionAttributeNames: { '#n': 'n', '#ttl': 'ttl' },
          ExpressionAttributeValues: { ':one': 1, ':ttl': ttl },
        }),
      );
    },
  };
}

export function makeHandler(store: CounterStore, now: () => Date = () => new Date()) {
  return async function handler(event: Pick<APIGatewayProxyEventV2, 'body' | 'isBase64Encoded'>): Promise<Result> {
    const text = event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body) : '';
    if (Buffer.byteLength(text) > MAX_EVENT_BYTES) return status(413);
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return status(400);
    }
    const parsed = analyticsEventSchema.safeParse(raw);
    if (!parsed.success) return status(400);
    const t = now();
    await store.increment(dayKey(t.toISOString().slice(0, 10)), counterKey(parsed.data), Math.floor(t.getTime() / 1000) + EVENT_TTL_SECONDS);
    return status(204);
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

/** Lambda entry point: one client per container, reused across requests. */
export async function handler(event: APIGatewayProxyEventV2): Promise<Result> {
  live ??= makeHandler(counterStore(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
