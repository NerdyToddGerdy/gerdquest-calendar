// Signed-in requests to the GerdQuest APIs (saves, commerce). Every call carries
// the player's access token; the server decides everything from that token,
// never from anything sent here.
import { accessToken } from './auth'
import type { CloudConfig } from './config'
import { netFetch } from './net'

/** Not signed in (or the sign-in lapsed): sync stops quietly. */
export class SignedOut extends Error {}

export type ApiName = 'saves' | 'commerce' | 'studio' | 'identity' | 'analytics'

/** An API answered with an error status. `code` and the message come from its `{ error, detail }` body. */
export class ApiError extends Error {
  readonly api: ApiName
  readonly status: number
  readonly body: unknown
  readonly code: string | undefined
  constructor(status: number, body: unknown, api: ApiName = 'saves') {
    const b = body as { error?: string; detail?: string } | null
    super(b?.detail ?? b?.error ?? `${api} API ${status}`)
    this.api = api
    this.status = status
    this.body = body
    this.code = b?.error
  }
}

export interface RequestOptions {
  body?: unknown
  /** Sent as `If-Match: "<rev>"` (saves' optimistic concurrency). */
  rev?: number
  /** HTTP statuses the caller handles itself instead of getting an ApiError. */
  allow?: number[]
}

/**
 * A request function for one API: adds the token, sends JSON, turns 401 into
 * SignedOut, a lost connection into Offline (netFetch), and any other error
 * status not in `allow` into an ApiError.
 */
export function signedInRequest(cfg: CloudConfig, base: string, api: ApiName, init: Pick<RequestInit, 'cache'> = {}) {
  return async function request(method: string, path: string, opts: RequestOptions = {}): Promise<Response> {
    const token = await accessToken(cfg)
    if (!token) throw new SignedOut()
    const headers: Record<string, string> = { authorization: `Bearer ${token}` }
    if (opts.body !== undefined) headers['content-type'] = 'application/json'
    if (opts.rev !== undefined) headers['if-match'] = `"${opts.rev}"`
    const res = await netFetch(`${base}${path}`, { ...init, method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) })
    if (res.status === 401) throw new SignedOut()
    if (!res.ok && !opts.allow?.includes(res.status)) throw new ApiError(res.status, await res.json().catch(() => null), api)
    return res
  }
}
