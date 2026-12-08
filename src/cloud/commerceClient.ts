// The commerce API over fetch (#3, step 2). Like the saves client, every call
// carries the signed-in player's access token and the server decides
// everything from it. Shapes from @gerdquest/api-types (types only).
import type { LibraryResponse, RunResponse } from '@gerdquest/api-types/commerce'
import type { CloudConfig } from './config'
import { signedInRequest } from './request'

export interface CommerceApi {
  library(): Promise<LibraryResponse>
  registerRun(campaignId: string, startDate: string, tz: string): Promise<RunResponse>
  /** A released pack (validated by the engine, not here). No start date: no pages, for choosing a campaign. */
  pages(campaignId: string, startDate: string | undefined, tz: string): Promise<unknown>
  deleteMe(): Promise<void>
}

export function commerceApi(cfg: CloudConfig, base: string): CommerceApi {
  // Released pages change by the day: never let the browser's cache answer.
  const request = signedInRequest(cfg, base, 'commerce', { cache: 'no-store' })
  const call = (method: string, path: string, body?: unknown) => request(method, path, { body })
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
