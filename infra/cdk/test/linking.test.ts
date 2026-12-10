import { describe, expect, it } from 'vitest';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { makeHandler } from '../lib/services/identity/handlers/api.js';
import { EMAIL_TAKEN_BY_GOOGLE, LINKED_MARKER, googleIdFrom, linkAccounts, preSignUp, type Account, type Directory } from '../lib/services/identity/linking.js';

// Joining Google to an email account (identity service). The rules run
// against an in-memory user pool; the Cognito calls are a thin adapter.

const email = (username: string, sub: string, address: string, extra: Partial<Account> = {}): Account => ({
  username, sub, email: address, emailVerified: true, status: 'CONFIRMED', googleId: null, ...extra,
});
const google = (googleId: string, sub: string, address: string): Account => ({
  username: `google_${googleId}`, sub, email: address, emailVerified: true, status: 'EXTERNAL_PROVIDER', googleId,
});

function pool(users: Account[]) {
  const tokens = new Map(users.map((u) => [tok(u.sub), u.username]));
  const log: string[] = [];
  const find = (username: string) => users.find((u) => u.username === username) ?? null;
  const dir: Directory = {
    async userForToken(t) {
      const u = tokens.get(t) && find(tokens.get(t)!);
      if (!u) throw new Error('bad token');
      return u;
    },
    user: async (n) => find(n),
    usersWithEmail: async (e) => users.filter((u) => u.email === e),
    async deleteUser(n) {
      log.push(`delete ${n}`);
      users.splice(users.findIndex((u) => u.username === n), 1);
    },
    async linkGoogle(n, g) {
      log.push(`link ${n} ${g}`);
      find(n)!.googleId = g;
    },
  };
  return { dir, log, users };
}

/** A stand-in access token, long enough for the API's schema. */
const tok = (sub: string) => `access-token-of-${sub}-for-tests`;

const signUp = (triggerSource: string, userName: string, attrs: Record<string, string>) => ({ triggerSource, userName, request: { userAttributes: attrs } });

describe('Google’s first sign-in (pre sign-up trigger)', () => {
  it('joins the email account with the same address, then stops the sign-up so the game signs in again', async () => {
    const p = pool([email('ann', 's-ann', 'ann@example.com')]);
    await expect(preSignUp(p.dir, signUp('PreSignUp_ExternalProvider', 'Google_123', { email: 'ann@example.com', email_verified: 'true' }))).rejects.toThrow(LINKED_MARKER);
    expect(p.log).toEqual(['link ann 123']);
  });

  it('gives Google its own account when no email account matches, or Google has not checked the address', async () => {
    const p = pool([email('ann', 's-ann', 'ann@example.com')]);
    await preSignUp(p.dir, signUp('PreSignUp_ExternalProvider', 'Google_9', { email: 'bob@example.com', email_verified: 'true' }));
    await preSignUp(p.dir, signUp('PreSignUp_ExternalProvider', 'Google_9', { email: 'ann@example.com', email_verified: 'false' }));
    expect(p.log).toEqual([]);
  });

  it('never joins an unconfirmed email account, or one that already has Google', async () => {
    const p = pool([email('ann', 's-ann', 'ann@example.com', { status: 'UNCONFIRMED', emailVerified: false })]);
    await preSignUp(p.dir, signUp('PreSignUp_ExternalProvider', 'Google_1', { email: 'ann@example.com', email_verified: 'true' }));
    const q = pool([email('cy', 's-cy', 'cy@example.com', { googleId: 'old' })]);
    await preSignUp(q.dir, signUp('PreSignUp_ExternalProvider', 'Google_2', { email: 'cy@example.com', email_verified: 'true' }));
    expect([...p.log, ...q.log]).toEqual([]);
  });

  it('refuses a new email account for an address that already signs in with Google', async () => {
    const p = pool([google('7', 's-g', 'dee@example.com')]);
    await expect(preSignUp(p.dir, signUp('PreSignUp_SignUp', 'x', { email: 'dee@example.com' }))).rejects.toThrow(EMAIL_TAKEN_BY_GOOGLE);
    await preSignUp(p.dir, signUp('PreSignUp_SignUp', 'x', { email: 'new@example.com' }));
  });
});

describe('Link Google (accounts that already exist apart)', () => {
  const publish = () => {
    const sent: [string, string][] = [];
    return { sent, fn: async (from: string, to: string) => void sent.push([from, to]) };
  };

  it('moves the Google account onto the email account: publish first, then delete, then link', async () => {
    const p = pool([email('ann', 's-ann', 'ann@example.com'), google('55', 's-g', 'ann.other@example.com')]);
    const m = publish();
    const out = await linkAccounts(p.dir, 'ann', tok('s-g'), m.fn);
    expect(out).toEqual({ ok: true, result: 'linked', from: 's-g', to: 's-ann', signInAgain: false });
    expect(m.sent).toEqual([['s-g', 's-ann']]);
    expect(p.log).toEqual(['delete google_55', 'link ann 55']);
  });

  it('works from the Google side too, and then asks for a fresh sign-in', async () => {
    const p = pool([email('ann', 's-ann', 'ann@example.com'), google('55', 's-g', 'ann@example.com')]);
    const out = await linkAccounts(p.dir, 'google_55', tok('s-ann'), publish().fn);
    expect(out).toMatchObject({ ok: true, result: 'linked', to: 's-ann', signInAgain: true });
  });

  it('refuses two email accounts, an email account that has Google already, and touches nothing', async () => {
    const p = pool([email('ann', 's-ann', 'a@example.com'), email('bob', 's-bob', 'b@example.com'), email('cy', 's-cy', 'c@example.com', { googleId: 'x' }), google('9', 's-g', 'g@example.com')]);
    const m = publish();
    expect(await linkAccounts(p.dir, 'ann', tok('s-bob'), m.fn)).toMatchObject({ ok: false, error: 'cannot_link' });
    expect(await linkAccounts(p.dir, 'cy', tok('s-g'), m.fn)).toMatchObject({ ok: false, error: 'already_has_google' });
    expect([m.sent, p.log]).toEqual([[], []]);
  });

  it('touches no account when the merge can’t be published', async () => {
    const p = pool([email('ann', 's-ann', 'a@example.com'), google('9', 's-g', 'g@example.com')]);
    await expect(linkAccounts(p.dir, 'ann', tok('s-g'), async () => { throw new Error('bus down'); })).rejects.toThrow('bus down');
    expect(p.log).toEqual([]);
  });

  it('says so when both sign-ins are already the same account', async () => {
    const p = pool([email('ann', 's-ann', 'a@example.com', { googleId: '9' })]);
    expect(await linkAccounts(p.dir, 'ann', tok('s-ann'), publish().fn)).toEqual({ ok: true, result: 'already' });
  });

  it('reads the Google id from Cognito’s identities attribute', () => {
    expect(googleIdFrom('[{"providerName":"Google","userId":"123"}]')).toBe('123');
    expect([googleIdFrom(undefined), googleIdFrom('nope')]).toEqual([null, null]);
  });
});

describe('account API', () => {
  const call = async (claims: Record<string, string> | undefined, body: unknown, routeKey = 'POST /v1/account/link') => {
    const p = pool([email('ann', 's-ann', 'a@example.com'), google('9', 's-g', 'g@example.com')]);
    const sent: string[] = [];
    const handler = makeHandler(p.dir, async (f, t) => void sent.push(`${f}>${t}`));
    const event = { routeKey, body: JSON.stringify(body), isBase64Encoded: false, requestContext: { authorizer: claims ? { jwt: { claims, scopes: [] } } : undefined } };
    const res = (await handler(event as unknown as APIGatewayProxyEventV2WithJWTAuthorizer)) as APIGatewayProxyStructuredResultV2;
    return { status: res.statusCode, body: JSON.parse(String(res.body)), sent };
  };
  const ann = { sub: 's-ann', username: 'ann', token_use: 'access' };

  it('links with the signed-in access token and the other account’s token', async () => {
    const r = await call(ann, { otherAccessToken: tok('s-g') });
    expect([r.status, r.body, r.sent]).toEqual([200, { result: 'linked', signInAgain: false }, ['s-g>s-ann']]);
    const same = await call(ann, { otherAccessToken: tok('s-ann') });
    expect([same.status, same.body.result]).toEqual([200, 'already']);
  });

  it('needs an access token (not an id token) and a well-formed body', async () => {
    expect((await call(undefined, {})).status).toBe(401);
    expect((await call({ ...ann, token_use: 'id' }, {})).status).toBe(401);
    expect((await call(ann, { otherAccessToken: 'x' })).status).toBe(400);
    expect((await call(ann, {}, 'POST /v1/other')).status).toBe(404);
  });
});
