import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { cognitoDirectory } from '../directory.js';
import { preSignUp, type PreSignUpEvent } from '../linking.js';

// Cognito pre sign-up trigger: attaches Google's first sign-in to the email
// account with the same (Google-verified) address, and refuses an email
// sign-up for an address that already signs in with Google. See linking.ts.

let client: CognitoIdentityProviderClient | undefined;

export async function handler<E extends PreSignUpEvent & { userPoolId: string }>(event: E): Promise<E> {
  client ??= new CognitoIdentityProviderClient({});
  await preSignUp(cognitoDirectory(client, event.userPoolId), event);
  return event;
}
