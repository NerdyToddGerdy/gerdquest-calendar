// Finding a player's Cognito account by email, for the owner's tools.
import { CognitoIdentityProviderClient, ListUsersCommand } from '@aws-sdk/client-cognito-identity-provider';
import { params } from '../lib/shared/contracts.js';
import { die, ssmReader, type AwsTarget } from './cli.js';

export interface PoolUser {
  poolId: string;
  username: string;
  sub: string;
}

/** The one account with this email on the stage's user pool; exits if there isn't exactly one. */
export async function userByEmail(target: AwsTarget, email: string): Promise<PoolUser> {
  const { stage, region, profile } = target;
  // The pool id is the last part of the issuer URL.
  const poolId = (await ssmReader(target)(params.identityIssuer(stage))).split('/').pop()!;
  const quoted = email.replace(/["\\]/g, '');
  const out = await new CognitoIdentityProviderClient({ region, profile }).send(new ListUsersCommand({ UserPoolId: poolId, Filter: `email = "${quoted}"`, Limit: 2 }));
  const users = out.Users ?? [];
  if (users.length !== 1) die(`✗ ${users.length} accounts have that email on ${stage}`);
  const u = users[0]!;
  return { poolId, username: u.Username!, sub: u.Attributes?.find((a) => a.Name === 'sub')?.Value ?? '' };
}
