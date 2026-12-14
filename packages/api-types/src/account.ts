// The identity service's account API (#2): joining a Google sign-in to an
// email account. Shared by the game and the Lambda.
import { z } from 'zod'
import { STUDIO_GROUPS, type StudioGroup } from './studio'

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

// ---------- Studio people (ADR 0012): admins only, from the creator page's Admin tab ----------
//
// The identity service owns the account groups, so it owns these routes:
//   GET    /v1/admin/studio/people          everyone with any studio level
//   PUT    /v1/admin/studio/people          set one account's levels (by email)
//   DELETE /v1/admin/studio/people/{sub}    take away all of one account's levels
// Every one needs an access token from the admin group (`owners`). Changes
// apply at the person's next sign-in (their token carries the groups).

/** One account with studio access. */
export interface StudioPerson {
  sub: string
  email: string
  /** Its studio levels, in STUDIO_GROUPS order. */
  levels: StudioGroup[]
  /** False when the account is disabled in the user pool. */
  enabled: boolean
}

export interface StudioPeopleResponse {
  people: StudioPerson[]
}

/** PUT /v1/admin/studio/people: the account's whole set of levels (none removes it from the studio). */
export const setStudioLevelsSchema = z.strictObject({
  email: z.email().max(254),
  levels: z.array(z.enum(STUDIO_GROUPS)).max(STUDIO_GROUPS.length),
})
export type SetStudioLevels = z.infer<typeof setStudioLevelsSchema>

export type AccountErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'no_account'
  | 'self_lockout'
  | 'other_unauthorized'
  | 'not_found'
  | 'cannot_link'
  | 'already_has_google'
  | 'unverified'

export interface AccountErrorResponse {
  error: AccountErrorCode | 'bad_request' | 'too_large'
  detail?: string
}
