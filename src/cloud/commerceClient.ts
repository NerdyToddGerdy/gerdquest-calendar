// The commerce API over fetch (#3, step 2). Like the saves client, every call
// carries the signed-in player's access token and the server decides
// everything from it. Shapes from @gerdquest/api-types (types only).
import type { LibraryResponse, RunResponse } from '@gerdquest/api-types/commerce'
import { accessToken } from './auth'
import type { CloudConfig } from './config'
import { netFetch } from './net'
import { SignedOut } from './savesClient'

export class CommerceError extends Error {
  readonly status: number
  readonly code: string | undefined
  constructor(status: number, body: unknown) {
    const b = body as { error?: string; detail?: string } | null
    super(b?.detail ?? b?.error ?? `commerce API ${status}`)
    this.status = status
    this.code = b?.error
  }
}

export interface CommerceApi {
  library(): Promise<LibraryResponse>
  registerRun(campaignId: string, startDate: string, tz: string): Promise<RunResponse>
  /** A released pack (validated by the engine, not here). No start date: no pages, for choosing a campaign. */
  pages(campaignId: string, startDate: string | undefined, tz: string): Promise<unknown>
  deleteMe(): Promise<void>
}

export function commerceApi(cfg: CloudConfig, base: string): CommerceApi {
  async function call(method: string, path: string, body?: unknown): Promise<Response> {
    const token = await accessToken(cfg)
    if (!token) throw new SignedOut()
    const headers: Record<string, string> = { authorization: `Bearer ${token}` }
    if (body !== undefined) headers['content-type'] = 'application/json'
    const res = await netFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' })
    if (res.status === 401) throw new SignedOut()
    if (!res.ok) throw new CommerceError(res.status, await res.json().catch(() => null))
    return res
  }
  const pack = (id: string) => `/v1/packs/${encodeURIComponent(id)}`
  return {
    library: async () => (await (await call('GET', '/v1/library')).json()) as LibraryResponse,
    registerRun: async (id, startDate, tz) => (await (await call('POST', `${pack(id)}/runs`, { startDate, tz })).json()) as RunResponse,
    async pages(id, startDate, tz) {
      const q = new URLSearchParams({ tz, ...(startDate ? { start: startDate } : {}) })
      return (await call('GET', `${pack(id)}/pages?${q}`)).json()
    },
    async deleteMe() {
      await call('DELETE', '/v1/me')
    },
  }
}
