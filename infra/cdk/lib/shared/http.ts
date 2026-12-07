import type { APIGatewayProxyEventV2, APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';

// Small HTTP helpers shared by the services' Lambda handlers. Each service
// still owns its routes, error codes and headers; this only removes the
// copy-pasted plumbing around them.

export type Result = APIGatewayProxyResultV2;
type Headers = Record<string, string>;

/** The request body as text, decoding API Gateway's base64 when it used it ('' when there is none). */
export const bodyText = (event: Pick<APIGatewayProxyEventV2, 'body' | 'isBase64Encoded'>): string =>
  event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body) : '';

/** The verified JWT `sub`: the only way a handler learns who the player is. Null when missing. */
export function subOf(event: APIGatewayProxyEventV2WithJWTAuthorizer): string | null {
  const sub = event.requestContext.authorizer?.jwt?.claims?.sub;
  return typeof sub === 'string' && sub.length > 0 ? sub : null;
}

/** The bit of a zod schema used here (kept structural so this package needs no zod of its own). */
export interface Schema<T> {
  safeParse(raw: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; result: Result };

/**
 * JSON responses for one service. `headers` go on every response it builds
 * (commerce adds `cache-control: private, no-store`). `E` is the service's
 * error-code union from its api-types.
 */
export function responses<E extends string>(headers: Headers = {}) {
  const json = (statusCode: number, body: unknown, extra: Headers = {}): Result => ({
    statusCode,
    headers: { 'content-type': 'application/json', ...headers, ...extra },
    body: JSON.stringify(body),
  });
  const fail = (statusCode: number, error: E | 'bad_request' | 'too_large', detail?: string) => json(statusCode, detail ? { error, detail } : { error });

  /** The body parsed as JSON and checked by `schema`; a 413/400 to return when it isn't. */
  function readBody<T>(event: Pick<APIGatewayProxyEventV2, 'body' | 'isBase64Encoded'>, schema: Schema<T>, maxBytes = Infinity): Parsed<T> {
    const text = bodyText(event);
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

  return { json, fail, readBody };
}
