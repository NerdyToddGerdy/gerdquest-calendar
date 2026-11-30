// The saves API over fetch (#2). Every call carries the signed-in player's
// access token; the server keys everything by that token, never by anything
// sent here. Shapes come from @gerdquest/api-types (types only: no zod in the
// game's bundle).
import type { ConflictResponse, GetSlotResponse, ListSlotsResponse, PutSlot, SlotMeta, WriteResponse } from '@gerdquest/api-types/saves'
import type { CalendarEntry } from '../calendarNotes'
import type { Progress } from '@questender/engine/progress'
import { accessToken } from './auth'
import type { CloudConfig } from './config'
import { netFetch } from './net'

export { Offline } from './net'

export type RemoteSlotMeta = SlotMeta

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  constructor(status: number, body: unknown) {
    super(`saves API ${status}`)
    this.status = status
    this.body = body
  }
}

/** Not signed in (or the sign-in lapsed): sync stops quietly. */
export class SignedOut extends Error {}

export type PutResult = { ok: true; rev: number } | { ok: false; conflict: ConflictResponse }

/** What sync needs from the server; tests pass a fake. */
export interface SavesApi {
  listSlots(): Promise<RemoteSlotMeta[]>
  getSlot(slotId: string): Promise<GetSlotResponse | null>
  putSlot(slotId: string, body: PutSlot, rev: number): Promise<PutResult>
  deleteSlot(slotId: string): Promise<void>
  getCalendar(): Promise<CalendarEntry[]>
  putCalendar(entries: CalendarEntry[]): Promise<void>
  getProgress(): Promise<{ progress: Progress; rev: number } | null>
  putProgress(progress: Progress, rev: number): Promise<PutResult>
  deleteMe(): Promise<void>
}

const revOf = (etag: string | null) => Number(/(\d+)/.exec(etag ?? '')?.[1] ?? 0)

export function savesApi(cfg: CloudConfig): SavesApi {
  async function call(method: string, path: string, opts: { body?: unknown; rev?: number } = {}): Promise<Response> {
    const token = await accessToken(cfg)
    if (!token) throw new SignedOut()
    const headers: Record<string, string> = { authorization: `Bearer ${token}` }
    if (opts.body !== undefined) headers['content-type'] = 'application/json'
    if (opts.rev !== undefined) headers['if-match'] = `"${opts.rev}"`
    const res = await netFetch(`${cfg.apiUrl}${path}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) })
    if (res.status === 401) throw new SignedOut()
    return res
  }
  async function ok(res: Response, ...allowed: number[]): Promise<Response> {
    if (res.ok || allowed.includes(res.status)) return res
    throw new ApiError(res.status, await res.json().catch(() => null))
  }
  const slot = (id: string) => `/v1/slots/${encodeURIComponent(id)}`

  return {
    async listSlots() {
      return ((await (await ok(await call('GET', '/v1/slots'))).json()) as ListSlotsResponse).slots
    },
    async getSlot(slotId) {
      const res = await ok(await call('GET', slot(slotId)), 404)
      return res.status === 404 ? null : ((await res.json()) as GetSlotResponse)
    },
    async putSlot(slotId, body, rev) {
      const res = await ok(await call('PUT', slot(slotId), { body, rev }), 412)
      return res.status === 412 ? { ok: false, conflict: (await res.json()) as ConflictResponse } : { ok: true, rev: ((await res.json()) as WriteResponse).rev }
    },
    async deleteSlot(slotId) {
      await ok(await call('DELETE', slot(slotId)), 404)
    },
    async getCalendar() {
      return ((await (await ok(await call('GET', '/v1/calendar'))).json()) as { entries: CalendarEntry[] }).entries
    },
    async putCalendar(entries) {
      await ok(await call('PUT', '/v1/calendar', { body: { entries } }))
    },
    async getProgress() {
      const res = await ok(await call('GET', '/v1/progress'), 404)
      if (res.status === 404) return null
      return { progress: ((await res.json()) as { progress: Progress }).progress, rev: revOf(res.headers.get('etag')) }
    },
    async putProgress(progress, rev) {
      const res = await ok(await call('PUT', '/v1/progress', { body: { progress }, rev }), 412)
      return res.status === 412 ? { ok: false, conflict: (await res.json()) as ConflictResponse } : { ok: true, rev: ((await res.json()) as WriteResponse).rev }
    },
    async deleteMe() {
      await ok(await call('DELETE', '/v1/me'))
    },
  }
}
