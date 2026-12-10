// Joining a Google sign-in to an email account (#2, ADR 0004 "Account
// linking"). Two ways in, one rule: no campaign is ever lost.
//
//  1. Automatically, at Google's first sign-in (pre sign-up trigger): when
//     Google vouches for the address and exactly one confirmed email account
//     has it, Google is attached to that account before a separate Google
//     account exists, so there is nothing to merge. Cognito still fails that
//     first attempt (the trigger aborts it on purpose, see LINKED_MARKER); the
//     game signs in again at once and lands in the email account.
//  2. By hand ("Link Google" in Settings), for accounts that already exist
//     apart: the player proves they hold both, the identity service publishes
//     AccountsMerged so saves and commerce move the Google account's data
//     onto the email account, then deletes the Google user and links Google
//     to the email account.
//
// Cognito can only attach an outside sign-in (Google) to a user; it can't join
// two email accounts, so the email account is always the one that stays.

export const GOOGLE = 'Google';

import { ACCOUNT_LINKED_MARKER } from '@gerdquest/api-types/account';

/** The pre sign-up trigger aborts Google's first sign-in with this after linking; the game retries. */
export const LINKED_MARKER = ACCOUNT_LINKED_MARKER;

export const EMAIL_TAKEN_BY_GOOGLE = 'This email already signs in with Google. Choose “Continue with Google” instead.';

/** What the linking code needs to know about a user. */
export interface Account {
  username: string;
  sub: string;
  email: string | null;
  emailVerified: boolean;
  /** Cognito's UserStatus: EXTERNAL_PROVIDER for a Google-only user, CONFIRMED for a finished email sign-up. */
  status: string;
  /** Google's user id, when Google signs in to this user (a Google-only user, or one already linked). */
  googleId: string | null;
}

/** The few Cognito calls linking makes (a port, so the rules are testable without AWS). */
export interface Directory {
  /** The user an access token belongs to (Cognito GetUser checks the token itself). */
  userForToken(accessToken: string): Promise<Account>;
  user(username: string): Promise<Account | null>;
  usersWithEmail(email: string): Promise<Account[]>;
  deleteUser(username: string): Promise<void>;
  /** Attach Google user `googleId` to email account `username`. */
  linkGoogle(username: string, googleId: string): Promise<void>;
}

export const isGoogleOnly = (a: Account) => a.status === 'EXTERNAL_PROVIDER' && !!a.googleId;
const isEmailAccount = (a: Account) => a.status !== 'EXTERNAL_PROVIDER';

/** Parses Cognito's `identities` attribute (JSON) for the Google user id. */
export function googleIdFrom(identities: string | undefined): string | null {
  if (!identities) return null;
  try {
    const list = JSON.parse(identities) as { providerName?: string; userId?: string }[];
    return list.find((i) => i.providerName === GOOGLE && typeof i.userId === 'string')?.userId ?? null;
  } catch {
    return null;
  }
}

/** The parts of Cognito's pre sign-up event used here. */
export interface PreSignUpEvent {
  triggerSource: string;
  userName: string;
  request: { userAttributes: Record<string, string | undefined> };
}

/**
 * Pre sign-up trigger. Returns normally to let the sign-up go ahead; throws to
 * stop it (Cognito shows the message, or the game reads LINKED_MARKER).
 */
export async function preSignUp(dir: Directory, event: PreSignUpEvent): Promise<void> {
  const email = event.request.userAttributes.email?.trim();
  if (!email) return;

  if (event.triggerSource === 'PreSignUp_ExternalProvider') {
    const [provider, ...rest] = event.userName.split('_');
    const googleId = rest.join('_');
    if (provider?.toLowerCase() !== GOOGLE.toLowerCase() || !googleId) return;
    // Only an address Google itself has checked may claim an account.
    if (event.request.userAttributes.email_verified !== 'true') return;
    const owners = (await dir.usersWithEmail(email)).filter((a) => isEmailAccount(a) && a.status === 'CONFIRMED' && a.emailVerified && !a.googleId);
    if (owners.length !== 1) return; // none (a new player) or ambiguous: Google gets its own account
    await dir.linkGoogle(owners[0].username, googleId);
    throw new Error(LINKED_MARKER);
  }

  if (event.triggerSource === 'PreSignUp_SignUp') {
    // A second, email account for an address Google already signs in with
    // would split the player's saves in two.
    if ((await dir.usersWithEmail(email)).some(isGoogleOnly)) throw new Error(EMAIL_TAKEN_BY_GOOGLE);
  }
}

export type LinkOutcome =
  | { ok: true; result: 'linked'; from: string; to: string; signInAgain: boolean }
  | { ok: true; result: 'already' }
  | { ok: false; error: 'cannot_link' | 'already_has_google' | 'unverified'; detail: string };

/**
 * "Link Google": the signed-in player (`username`) and the account that
 * `otherAccessToken` belongs to become one. `publishMerge` must succeed before
 * any user is touched, so a failure leaves both accounts as they were.
 */
export async function linkAccounts(
  dir: Directory,
  username: string,
  otherAccessToken: string,
  publishMerge: (from: string, to: string) => Promise<void>,
): Promise<LinkOutcome> {
  const me = await dir.user(username);
  if (!me) return { ok: false, error: 'cannot_link', detail: 'your account was not found' };
  const other = await dir.userForToken(otherAccessToken);
  if (other.sub === me.sub) return { ok: true, result: 'already' };

  const email = [me, other].find(isEmailAccount);
  const google = [me, other].find(isGoogleOnly);
  if (!email || !google) return { ok: false, error: 'cannot_link', detail: 'only a Google sign-in can be linked to an email account' };
  if (email.googleId) return { ok: false, error: 'already_has_google', detail: 'this email account already has a Google sign-in' };
  if (!email.emailVerified || email.status !== 'CONFIRMED') return { ok: false, error: 'unverified', detail: 'confirm the email account first' };

  await publishMerge(google.sub, email.sub);
  await dir.deleteUser(google.username);
  await dir.linkGoogle(email.username, google.googleId!);
  return { ok: true, result: 'linked', from: google.sub, to: email.sub, signInAgain: me.sub === google.sub };
}
