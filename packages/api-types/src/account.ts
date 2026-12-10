// The identity service's account API (#2): joining a Google sign-in to an
// email account. Shared by the game and the Lambda.
import { z } from 'zod'

export { ACCOUNT_LINKED_MARKER } from './linkMarker'

/** POST /v1/account/link, sent with the signed-in account's access token. */
export const linkAccountSchema = z.strictObject({
  /** An access token of the other account, from signing in to it just now. */
  otherAccessToken: z.string().min(20).max(4096),
})
export type LinkAccountRequest = z.infer<typeof linkAccountSchema>

export interface LinkAccountResponse {
  /** linked: one account now; already: they were one account all along. */
  result: 'linked' | 'already'
  /** The signed-in account was the Google one, which no longer exists: sign in again (with Google). */
  signInAgain: boolean
}

export type AccountErrorCode =
  | 'unauthorized'
  | 'other_unauthorized'
  | 'not_found'
  | 'cannot_link'
  | 'already_has_google'
  | 'unverified'

export interface AccountErrorResponse {
  error: AccountErrorCode | 'bad_request' | 'too_large'
  detail?: string
}
