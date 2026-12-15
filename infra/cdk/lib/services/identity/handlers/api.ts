import { CognitoIdentityProviderClient, NotAuthorizedException } from '@aws-sdk/client-cognito-identity-provider';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { linkAccountSchema, setStudioLevelsSchema, type AccountErrorCode, type StudioPeopleResponse } from '@gerdquest/api-types/account';
import { OWNERS_GROUP } from '@gerdquest/api-types/studio';
import { groupsOf } from '../../../shared/groups.js';
import { cognitoPeople, listPeople, setLevels, type PeopleDirectory } from '../studioPeople.js';
import { responses, type Result } from '../../../shared/http.js';
import { sources, type Events } from '../../../shared/contracts.js';
import { cognitoDirectory } from '../directory.js';
import { linkAccounts, type Directory } from '../linking.js';

// Identity's account API. The player comes only from the verified access
// token (its `username` claim); the other account is proven by its own
// access token, which Cognito checks.

type Event = APIGatewayProxyEventV2WithJWTAuthorizer;

const { json, fail, readBody } = responses<AccountErrorCode>({ 'cache-control': 'private, no-store' });

/** The creator page's Admin tab (ADR 0012): studio people, for admins only. */
async function studioAdmin(event: Event, people: PeopleDirectory, callerSub: string): Promise<Result> {
  if (!groupsOf(event).includes(OWNERS_GROUP)) return fail(403, 'forbidden');
  switch (event.routeKey) {
    case 'GET /v1/admin/studio/people':
      return json(200, { people: await listPeople(people) } satisfies StudioPeopleResponse);
    case 'PUT /v1/admin/studio/people': {
      const body = readBody(event, setStudioLevelsSchema, 4_096);
      if (!body.ok) return body.result;
      const found = await people.byEmail(body.value.email);
      if (found.length !== 1) return fail(404, 'no_account', found.length ? 'more than one account has that email' : 'no account has that email: they need to sign in to the game once first');
      const out = await setLevels(people, callerSub, found[0]!, body.value.levels);
      return out.ok ? json(200, out.person) : fail(out.status, out.error, out.detail);
    }
    case 'DELETE /v1/admin/studio/people/{sub}': {
      const user = await people.bySub(event.pathParameters?.sub ?? '');
      if (!user) return fail(404, 'no_account');
      const out = await setLevels(people, callerSub, user, []);
      return out.ok ? { statusCode: 204 } : fail(out.status, out.error, out.detail);
    }
    default:
      return fail(404, 'not_found');
  }
}

export function makeHandler(dir: Directory, publishMerge: (from: string, to: string) => Promise<void>, people?: PeopleDirectory) {
  return async function handler(event: Event): Promise<Result> {
    if (event.routeKey === 'GET /v1/health') return json(200, { ok: true, service: 'identity' });
    const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
    const username = claims.username;
    if (typeof username !== 'string' || !username || claims.token_use !== 'access') return fail(401, 'unauthorized');
    if (event.routeKey.includes(' /v1/admin/')) return people ? studioAdmin(event, people, String(claims.sub ?? '')) : fail(404, 'not_found');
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
    const cognito = new CognitoIdentityProviderClient({});
    live = makeHandler(cognitoDirectory(cognito, process.env.POOL_ID!), async (from, to) => {
      const out = await bus.send(
        new PutEventsCommand({
          Entries: [{ EventBusName: process.env.BUS_NAME!, Source: sources.identity, DetailType: 'AccountsMerged', Detail: JSON.stringify(detail(from, to)) }],
        }),
      );
      if (out.FailedEntryCount) throw new Error(`AccountsMerged not published: ${out.Entries?.[0]?.ErrorCode}`);
    }, cognitoPeople(cognito, process.env.POOL_ID!));
  }
  return live(event);
}
