// Sign-in for cloud saves (#2): Cognito's hosted pages with the authorization
// code flow and PKCE. The browser client has no secret, so nothing here can
// be charged or reused elsewhere. Tokens stay in this browser's storage; the
// refresh token (30 days) keeps the player signed in between visits.
import { ACCOUNT_LINKED_MARKER } from '@gerdquest/api-types/link-marker'
import { redirectUri, type CloudConfig } from './config'
import { netFetch } from './net'
import { readJSON, removeKey, writeJSON } from '../storage'

const SESSION_KEY = 'gerdquest.auth'
const PENDING_KEY = 'gerdquest.auth.pending'
/** Set while signing in again after Google was linked to an email account, so that happens once. */
const RELINK_KEY = 'gerdquest.auth.relinked'
/** Who was signed in when the sign-in ran out (not a sign-out the player chose): their desk waits, hidden, for them. */
const LAPSED_KEY = 'gerdquest.auth.lapsed'
const SCOPES = 'openid email profile aws.cognito.signin.user.admin'

export interface Session {
  accessToken: string
  idToken: string
  refreshToken: string
  /** ms since epoch when the access token stops working. */
  expiresAt: number
}

type Listener = () => void
const listeners = new Set<Listener>()
export function subscribeAuth(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const changed = () => listeners.forEach((fn) => fn())

function readSession(): Session | null {
  const s = readJSON<Session | null>(SESSION_KEY, null)
  return s && typeof s.refreshToken === 'string' && typeof s.accessToken === 'string' ? s : null
}

function writeSession(s: Session | null) {
  // Storage unavailable: signed in for this page only.
  if (s) writeJSON(SESSION_KEY, s)
  else removeKey(SESSION_KEY)
  changed()
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

function randomString(bytes = 32): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)))
}

async function challenge(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
}

/** The claims in a JWT (not verified: only for showing who is signed in). */
export function claims(jwt: string): Record<string, unknown> {
  try {
    const part = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0)))) as Record<string, unknown>
  } catch {
    return {}
  }
}

/** The signed-in player's email, or null when signed out. */
export function signedInEmail(): string | null {
  const s = readSession()
  if (!s) return null
  const email = claims(s.idToken).email
  return typeof email === 'string' ? email : ''
}

export const isSignedIn = () => readSession() !== null

/** The signed-in account's id (the token's `sub`), or null when signed out. */
export function signedInSub(): string | null {
  const s = readSession()
  const sub = s ? claims(s.idToken).sub : null
  return typeof sub === 'string' ? sub : null
}

/** An account whose sign-in ran out on this device. */
export interface Lapsed {
  email: string | null
  sub: string | null
}

/** The account whose sign-in ran out here, until it signs in again or the player leaves its desk. */
export function lapsedAccount(): Lapsed | null {
  const l = readJSON<Partial<Lapsed> | null>(LAPSED_KEY, null)
  if (!l || typeof l !== 'object') return null
  return { email: typeof l.email === 'string' ? l.email : null, sub: typeof l.sub === 'string' ? l.sub : null }
}

export function clearLapsed() {
  removeKey(LAPSED_KEY)
  changed()
}

/**
 * The Cognito groups in a token's claims (`cognito:groups`). Not verified:
 * only for showing links; the studio API decides access from its own check.
 */
export function groupsInToken(jwt: string): string[] {
  const g = claims(jwt)['cognito:groups']
  return Array.isArray(g) ? g.filter((x): x is string => typeof x === 'string') : []
}

/** Groups that open the creator page (campaign studio, ADR 0007). */
export const CREATOR_GROUPS = ['creators', 'editors', 'owners'] as const
export const hasCreatorAccess = (groups: readonly string[]) => groups.some((g) => (CREATOR_GROUPS as readonly string[]).includes(g))

/**
 * Whether the signed-in account may use the creator page, from its access
 * token. A new invite shows once the token renews (within the hour) or at the
 * next sign-in.
 */
export function signedInCreator(): boolean {
  const s = readSession()
  return !!s && hasCreatorAccess(groupsInToken(s.accessToken))
}

/**
 * How Google relates to the signed-in account: 'only' for a Google account,
 * 'linked' for an email account Google also signs in to, 'none' for an email
 * account alone; null when signed out.
 */
export function signedInGoogle(): 'none' | 'only' | 'linked' | null {
  const s = readSession()
  if (!s) return null
  const c = claims(s.idToken)
  const viaGoogle = Array.isArray(c.identities) && c.identities.some((i) => (i as { providerName?: string })?.providerName === 'Google')
  if (!viaGoogle) return 'none'
  return String(c['cognito:username'] ?? '').toLowerCase().startsWith('google_') ? 'only' : 'linked'
}

export interface SignInOptions {
  /** Skip Cognito's page and go straight to one way of signing in. */
  provider?: 'Google' | 'COGNITO'
  /** 'link': sign in to a second account to join it to this one; the session stays as it is. */
  purpose?: 'link'
}

interface Pending {
  verifier: string
  state: string
  purpose?: 'link'
}

/** Go to Cognito's sign-in page; it comes back to this page with a code. */
export async function signIn(cfg: CloudConfig, go: (url: string) => void = (u) => location.assign(u), opts: SignInOptions = {}) {
  const verifier = randomString(48)
  const state = randomString(16)
  const pending: Pending = { verifier, state, ...(opts.purpose ? { purpose: opts.purpose } : {}) }
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending))
  const q = new URLSearchParams({
    ...(opts.provider ? { identity_provider: opts.provider } : {}),
    response_type: 'code',
    client_id: cfg.clientId,
    redirect_uri: redirectUri(),
    scope: SCOPES,
    state,
    code_challenge: await challenge(verifier),
    code_challenge_method: 'S256',
  })
  go(`${cfg.authUrl}/oauth2/authorize?${q}`)
}

interface TokenResponse {
  access_token: string
  id_token: string
  refresh_token?: string
  expires_in: number
}

/** The sign-in service (Cognito) answered a token request with an error status. */
export class SignInError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`sign-in failed (${status})`)
    this.name = 'SignInError'
    this.status = status
  }
}

async function tokenRequest(cfg: CloudConfig, body: Record<string, string>): Promise<TokenResponse> {
  const res = await netFetch(`${cfg.authUrl}/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: cfg.clientId, ...body }),
  })
  if (!res.ok) throw new SignInError(res.status)
  return (await res.json()) as TokenResponse
}

let signInError: string | null = null
/** Why the last sign-in redirect failed, once (then forgotten). */
export function takeSignInError(): string | null {
  const e = signInError
  signInError = null
  return e
}

let linkTokens: Session | null = null
/** The second account's tokens from a 'link' sign-in that just finished, once (then forgotten). */
export function takeLinkTokens(): Session | null {
  const t = linkTokens
  linkTokens = null
  return t
}

/** Make `s` this browser's sign-in (after linking from the Google side, the email account is the one that stays). */
export function adoptSession(s: Session) {
  writeSession(s)
}

const toSession = (t: TokenResponse): Session => ({ accessToken: t.access_token, idToken: t.id_token, refreshToken: t.refresh_token!, expiresAt: Date.now() + t.expires_in * 1000 })

/**
 * If this page was opened by Cognito's redirect (`?code=…&state=…`), finish
 * signing in and take the code out of the address bar. Returns true when that
 * happened. A code with the wrong state is ignored. A 'link' sign-in keeps
 * the current session and leaves its tokens for `takeLinkTokens`.
 */
export async function completeSignIn(cfg: CloudConfig, go?: (url: string) => void): Promise<boolean> {
  const url = new URL(location.href)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const error = url.searchParams.get('error')
  if (!code && !error) return false
  const detail = url.searchParams.get('error_description')
  // Google was just linked to the email account with this address: sign in once more (see ACCOUNT_LINKED_MARKER).
  const relink = !!error && !!detail?.includes(ACCOUNT_LINKED_MARKER) && !sessionStorage.getItem(RELINK_KEY)
  if (error && !relink) {
    signInError = `Sign-in didn’t work (${detail && detail !== error ? `${error}: ${detail}` : error}). Try again later.`
    console.warn(signInError)
  }
  for (const k of ['code', 'state', 'error', 'error_description']) url.searchParams.delete(k)
  history.replaceState(history.state, '', url.pathname + url.search + url.hash)
  let pending: Pending | null = null
  try {
    pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null')
    sessionStorage.removeItem(PENDING_KEY)
  } catch {
    /* ignore */
  }
  if (relink) {
    sessionStorage.setItem(RELINK_KEY, '1')
    await signIn(cfg, go, { provider: 'Google', purpose: pending?.purpose })
    return false
  }
  if (!code || !pending || pending.state !== state) {
    if (code && !signInError) signInError = 'Sign-in didn’t finish. Try signing in again.'
    return false
  }
  let t: TokenResponse
  try {
    t = await tokenRequest(cfg, { grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: pending.verifier })
  } catch (e) {
    signInError = 'Sign-in didn’t finish. Try signing in again.'
    throw e
  }
  sessionStorage.removeItem(RELINK_KEY)
  if (pending.purpose === 'link') {
    linkTokens = toSession(t)
    return false
  }
  writeSession(toSession(t))
  return true
}

/** A current access token (refreshed when needed), or null when signed out or the sign-in has lapsed. */
export async function accessToken(cfg: CloudConfig): Promise<string | null> {
  const s = readSession()
  if (!s) return null
  if (s.expiresAt - 60_000 > Date.now()) return s.accessToken
  try {
    const t = await tokenRequest(cfg, { grant_type: 'refresh_token', refresh_token: s.refreshToken })
    writeSession({ ...s, accessToken: t.access_token, idToken: t.id_token, expiresAt: Date.now() + t.expires_in * 1000 })
    return t.access_token
  } catch (e) {
    // A refused refresh token (revoked, expired) means signed out; a network error doesn't.
    // Remember whose it was: their campaigns stay hidden on this device until they sign in again.
    if (e instanceof SignInError && e.status === 400) {
      const c = claims(s.idToken)
      writeJSON(LAPSED_KEY, { email: typeof c.email === 'string' ? c.email : null, sub: typeof c.sub === 'string' ? c.sub : null })
      writeSession(null)
    }
    throw e
  }
}

/** Forget this browser's sign-in. The copy of the campaigns on this device stays. */
export async function signOut(cfg: CloudConfig) {
  const s = readSession()
  writeSession(null)
  if (!s) return
  // Best effort: revoke the refresh token so a copied one stops working.
  await fetch(`${cfg.authUrl}/oauth2/revoke`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: s.refreshToken, client_id: cfg.clientId }),
  }).catch(() => {})
}

/**
 * Cognito's logout page: it clears the sign-in session its own page keeps, then
 * comes back here. Without it, the next "Sign in" would pass straight through
 * as the same account instead of showing the sign-in page.
 */
export function logoutUrl(cfg: CloudConfig): string {
  return `${cfg.authUrl}/logout?${new URLSearchParams({ client_id: cfg.clientId, logout_uri: redirectUri() })}`
}

/** Delete the Cognito user with their own access token. The services' data goes first (see sync.ts). */
export async function deleteUser(cfg: CloudConfig) {
  const token = await accessToken(cfg)
  if (!token) throw new Error('Sign in again to delete your account.')
  const res = await fetch(`https://cognito-idp.${cfg.region}.amazonaws.com/`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': 'AWSCognitoIdentityProviderService.DeleteUser' },
    body: JSON.stringify({ AccessToken: token }),
  })
  if (!res.ok) throw new Error(`Couldn't delete the account (${res.status}).`)
  writeSession(null)
}
