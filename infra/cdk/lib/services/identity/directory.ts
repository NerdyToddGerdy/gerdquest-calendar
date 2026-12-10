import {
  AdminDeleteUserCommand,
  AdminGetUserCommand,
  AdminLinkProviderForUserCommand,
  CognitoIdentityProviderClient,
  GetUserCommand,
  ListUsersCommand,
  UserNotFoundException,
  type AttributeType,
} from '@aws-sdk/client-cognito-identity-provider';
import { GOOGLE, googleIdFrom, type Account, type Directory } from './linking.js';

const attrs = (list: AttributeType[] | undefined) => Object.fromEntries((list ?? []).map((a) => [a.Name, a.Value]));

function account(username: string, status: string | undefined, list: AttributeType[] | undefined): Account {
  const a = attrs(list);
  return {
    username,
    sub: String(a.sub ?? ''),
    email: a.email ?? null,
    emailVerified: a.email_verified === 'true',
    status: status ?? '',
    googleId: googleIdFrom(a.identities),
  };
}

/** Linking's Cognito calls, for one user pool. */
export function cognitoDirectory(client: CognitoIdentityProviderClient, poolId: string): Directory {
  const user = async (username: string): Promise<Account | null> => {
    try {
      const out = await client.send(new AdminGetUserCommand({ UserPoolId: poolId, Username: username }));
      return account(out.Username ?? username, out.UserStatus, out.UserAttributes);
    } catch (e) {
      if (e instanceof UserNotFoundException) return null;
      throw e;
    }
  };
  return {
    user,
    async userForToken(accessToken) {
      // GetUser fails unless the token is a live access token of this pool.
      const out = await client.send(new GetUserCommand({ AccessToken: accessToken }));
      const found = await user(out.Username!);
      if (!found) throw new Error('user not found');
      return found;
    },
    async usersWithEmail(email) {
      const quoted = email.replace(/["\\]/g, '');
      const out = await client.send(new ListUsersCommand({ UserPoolId: poolId, Filter: `email = "${quoted}"`, Limit: 10 }));
      return (out.Users ?? []).map((u) => account(u.Username ?? '', u.UserStatus, u.Attributes));
    },
    async deleteUser(username) {
      await client.send(new AdminDeleteUserCommand({ UserPoolId: poolId, Username: username }));
    },
    async linkGoogle(username, googleId) {
      await client.send(
        new AdminLinkProviderForUserCommand({
          UserPoolId: poolId,
          DestinationUser: { ProviderName: 'Cognito', ProviderAttributeValue: username },
          SourceUser: { ProviderName: GOOGLE, ProviderAttributeName: 'Cognito_Subject', ProviderAttributeValue: googleId },
        }),
      );
    },
  };
}
