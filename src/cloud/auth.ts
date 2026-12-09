// Sign-in for cloud saves (#2): Cognito's hosted pages with the authorization
// code flow and PKCE. The browser client has no secret, so nothing here can
// be charged or reused elsewhere. Tokens stay in this browser's storage; the
// refresh token (30 days) keeps the player signed in between visits.
import { redirectUri, type CloudConfig } from './config'
import { netFetch } from './net'
import { readJSON, removeKey, writeJSON } from '../storage'

const SESSION_KEY = 'gerdquest.auth'
const PENDING_KEY = 'gerdquest.auth.pending'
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

/** Go to Cognito's sign-in page; it comes back to this page with a code. */
export async function signIn(cfg: CloudConfig, go: (url: string) => void = (u) => location.assign(u)) {
  const verifier = randomString(48)
  const state = randomString(16)
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, state }))
  const q = new URLSearchParams({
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

/**
 * If this page was opened by Cognito's redirect (`?code=…&state=…`), finish
 * signing in and take the code out of the address bar. Returns true when that
 * happened. A code with the wrong state is ignored.
 */
export async function completeSignIn(cfg: CloudConfig): Promise<boolean> {
  const url = new URL(location.href)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const error = url.searchParams.get('error')
  if (!code && !error) return false
  if (error) {
    const detail = url.searchParams.get('error_description')
    signInError = `Sign-in didn’t work (${detail && detail !== error ? `${error}: ${detail}` : error}). Try again later.`
    console.warn(signInError)
  }
  for (const k of ['code', 'state', 'error', 'error_description']) url.searchParams.delete(k)
  history.replaceState(history.state, '', url.pathname + url.search + url.hash)
  let pending: { verifier: string; state: string } | null = null
  try {
    pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null')
    sessionStorage.removeItem(PENDING_KEY)
  } catch {
    /* ignore */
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
  writeSession({ accessToken: t.access_token, idToken: t.id_token, refreshToken: t.refresh_token!, expiresAt: Date.now() + t.expires_in * 1000 })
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
    if (e instanceof SignInError && e.status === 400) writeSession(null)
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
