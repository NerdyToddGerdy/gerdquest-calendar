// "Want to be a creator?" (the game's menu): a signed-in player who isn't a
// creator yet asks to become one. The studio service keeps the request (one
// per account, with the account's own email); admins answer it on the
// creator page. This module is small on purpose: the menu reads only whether
// requests are possible and whether this account already sent one; the
// dialog and its calls load with the dialog.
import type { MyCreatorRequestResponse } from '@gerdquest/api-types/studio'
import { cloudConfig, studioApiUrl } from './config'
import { signedInRequest } from './request'

/** This build can send creator requests (it has accounts and the studio). */
export const creatorRequestsOn = !!cloudConfig && !!studioApiUrl

const key = (email: string) => `gerdquest.creatorRequest.${email.toLowerCase()}`

/** This account (by email) has sent a request from this browser, or was told it had one. */
export function creatorRequestSent(email: string | null): boolean {
  if (!email) return false
  try {
    return !!localStorage.getItem(key(email))
  } catch {
    return false
  }
}

function remember(email: string, at: string) {
  try {
    localStorage.setItem(key(email), at)
  } catch {
    /* storage off: the server still refuses a second request */
  }
}

const studio = () => {
  if (!cloudConfig || !studioApiUrl) throw new Error("Creator requests aren't switched on for this version of the site.")
  return signedInRequest(cloudConfig, studioApiUrl, 'studio', { cache: 'no-store' })
}

/** This account's request, if any (from another device too). Remembers one it finds. */
export async function myCreatorRequest(email: string): Promise<MyCreatorRequestResponse['request']> {
  const { request } = (await (await studio()('GET', '/v1/creator-requests/mine')).json()) as MyCreatorRequestResponse
  if (request) remember(email, request.at)
  return request
}

/** Send the request, with an optional note. A second request answers with the first. */
export async function sendCreatorRequest(email: string, message: string): Promise<NonNullable<MyCreatorRequestResponse['request']>> {
  const body = message.trim() ? { message: message.trim() } : {}
  const { request } = (await (await studio()('POST', '/v1/creator-requests', { body })).json()) as MyCreatorRequestResponse
  remember(email, request!.at)
  return request!
}
