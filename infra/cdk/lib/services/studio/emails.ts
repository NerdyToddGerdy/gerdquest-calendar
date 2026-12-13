import { CognitoIdentityProviderClient, GetUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import { testerKey } from '@gerdquest/api-types/studio';

/** The caller's verified email address (lower case), or null when it has none or isn't verified. */
export type EmailOf = (accessToken: string) => Promise<string | null>;

/**
 * Asks Cognito who the token belongs to, with the caller's own access token
 * (GetUser, under the token's aws.cognito.signin.user.admin scope). The studio
 * needs no access to identity's user pool for this (ADR 0005): it learns only
 * the caller's own address, never anyone else's.
 */
export function cognitoEmailOf(client: CognitoIdentityProviderClient): EmailOf {
  return async (accessToken) => {
    try {
      const out = await client.send(new GetUserCommand({ AccessToken: accessToken }));
      const a = Object.fromEntries((out.UserAttributes ?? []).map((x) => [x.Name, x.Value]));
      return a.email && a.email_verified === 'true' ? testerKey(a.email) : null;
    } catch (e) {
      // A revoked or expired token: nothing is shared with nobody.
      console.warn(JSON.stringify({ msg: 'GetUser failed', name: (e as Error).name }));
      return null;
    }
  };
}
