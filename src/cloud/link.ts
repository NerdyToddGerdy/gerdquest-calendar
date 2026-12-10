// "Link Google" (#2): join a Google sign-in and an email account that exist
// apart, so both open the same campaigns. The player signs in to the other
// account (its tokens never become this browser's session unless the Google
// account was the one signed in, since that one goes away); the identity
// service merges the two and the next syncs bring everything together.
import type { AccountErrorResponse, LinkAccountResponse } from '@gerdquest/api-types/account'
import { accessToken, adoptSession, signIn, signedInGoogle, type Session } from './auth'
import type { CloudConfig } from './config'
import { netFetch } from './net'

export interface AccountNotice {
  title: string
  text: string
}

let notice: AccountNotice | null = null
/** What the last link attempt came to, once (then forgotten). */
export function takeAccountNotice(): AccountNotice | null {
  const n = notice
  notice = null
  return n
}

/** Start linking: sign in to the other kind of account (Google, or the email account). */
export function startLink(cfg: CloudConfig, go?: (url: string) => void) {
  return signIn(cfg, go, { provider: signedInGoogle() === 'only' ? 'COGNITO' : 'Google', purpose: 'link' })
}

const FAILED: Record<string, string> = {
  cannot_link: 'Only a Google sign-in and an email account can be linked. Two email accounts, or two Google accounts, can’t be joined.',
  already_has_google: 'This email account already has a Google sign-in linked. Sign in with that Google account instead.',
  unverified: 'Confirm your email account first (use the code we emailed you), then link again.',
  other_unauthorized: 'The second sign-in expired before it could be linked. Try linking again.',
}

/**
 * Finish linking with the other account's tokens. `resync` runs now and again
 * a little later: the saves move over on the server a few seconds after the link.
 */
export async function finishLink(cfg: CloudConfig, apiUrl: string, other: Session, resync: () => void, wait: (ms: number) => void = (ms) => setTimeout(resync, ms)) {
  try {
    const token = await accessToken(cfg)
    if (!token) throw new Error('signed out')
    const res = await netFetch(`${apiUrl}/v1/account/link`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ otherAccessToken: other.accessToken }),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as Partial<AccountErrorResponse>
      notice = { title: 'Not linked', text: FAILED[body.error ?? ''] ?? `Linking didn’t work (${res.status}). Nothing was changed. Try again later.` }
      return
    }
    const out = (await res.json()) as LinkAccountResponse
    if (out.signInAgain) adoptSession(other)
    notice =
      out.result === 'already'
        ? { title: 'Already linked', text: 'Google and your email already sign in to this same account.' }
        : { title: 'Accounts linked', text: 'Google and your email now sign in to the same account. Campaigns from both are coming onto this desk; nothing from either was lost.' }
    resync()
    wait(5000)
    wait(15000)
  } catch (e) {
    console.warn('Linking failed:', e)
    notice = { title: 'Not linked', text: 'Linking didn’t finish (no connection?). Nothing was changed. Try again later.' }
  }
}
