import { CognitoIdentityProviderClient, NotAuthorizedException } from '@aws-sdk/client-cognito-identity-provider';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { linkAccountSchema, type AccountErrorCode } from '@gerdquest/api-types/account';
import { responses, type Result } from '../../../shared/http.js';
import { sources, type Events } from '../../../shared/contracts.js';
import { cognitoDirectory } from '../directory.js';
import { linkAccounts, type Directory } from '../linking.js';

// Identity's account API. The player comes only from the verified access
// token (its `username` claim); the other account is proven by its own
// access token, which Cognito checks.

type Event = APIGatewayProxyEventV2WithJWTAuthorizer;

const { json, fail, readBody } = responses<AccountErrorCode>({ 'cache-control': 'private, no-store' });

export function makeHandler(dir: Directory, publishMerge: (from: string, to: string) => Promise<void>) {
  return async function handler(event: Event): Promise<Result> {
    if (event.routeKey === 'GET /v1/health') return json(200, { ok: true, service: 'identity' });
    const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
    const username = claims.username;
    if (typeof username !== 'string' || !username || claims.token_use !== 'access') return fail(401, 'unauthorized');
    if (event.routeKey !== 'POST /v1/account/link') return fail(404, 'not_found');

    const body = readBody(event, linkAccountSchema, 8_192);
    if (!body.ok) return body.result;
    try {
      const out = await linkAccounts(dir, username, body.value.otherAccessToken, publishMerge);
      if (!out.ok) return fail(409, out.error, out.detail);
      return json(200, out.result === 'linked' ? { result: 'linked', signInAgain: out.signInAgain } : { result: 'already', signInAgain: false });
    } catch (e) {
      if (e instanceof NotAuthorizedException) return fail(401, 'other_unauthorized', 'the other sign-in has expired; sign in to it again');
      throw e;
    }
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: Event): Promise<Result> {
  if (!live) {
    const bus = new EventBridgeClient({});
    const detail: (from: string, to: string) => Events['AccountsMerged'] = (from, to) => ({ from, to, mergedAt: new Date().toISOString() });
    live = makeHandler(cognitoDirectory(new CognitoIdentityProviderClient({}), process.env.POOL_ID!), async (from, to) => {
      const out = await bus.send(
        new PutEventsCommand({
          Entries: [{ EventBusName: process.env.BUS_NAME!, Source: sources.identity, DetailType: 'AccountsMerged', Detail: JSON.stringify(detail(from, to)) }],
        }),
      );
      if (out.FailedEntryCount) throw new Error(`AccountsMerged not published: ${out.Entries?.[0]?.ErrorCode}`);
    });
  }
  return live(event);
}
