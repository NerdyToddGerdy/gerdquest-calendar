// The saves API over fetch (#2). Every call carries the signed-in player's
// access token; the server keys everything by that token, never by anything
// sent here. Shapes come from @gerdquest/api-types (types only: no zod in the
// game's bundle).
import type { ConflictResponse, GetSlotResponse, ListSlotsResponse, PutSlot, SlotMeta, WriteResponse } from '@gerdquest/api-types/saves'
import type { CalendarEntry } from '../calendarNotes'
import type { Progress } from '@questender/engine/progress'
import type { CloudConfig } from './config'
import { signedInRequest } from './request'

export { Offline } from './net'
export { ApiError, SignedOut } from './request'
export { SignInError } from './auth'

export type RemoteSlotMeta = SlotMeta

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
  const call = signedInRequest(cfg, cfg.apiUrl, 'saves')
  const slot = (id: string) => `/v1/slots/${encodeURIComponent(id)}`
  const putResult = async (res: Response): Promise<PutResult> =>
    res.status === 412 ? { ok: false, conflict: (await res.json()) as ConflictResponse } : { ok: true, rev: ((await res.json()) as WriteResponse).rev }

  return {
    async listSlots() {
      return ((await (await call('GET', '/v1/slots')).json()) as ListSlotsResponse).slots
    },
    async getSlot(slotId) {
      const res = await call('GET', slot(slotId), { allow: [404] })
      return res.status === 404 ? null : ((await res.json()) as GetSlotResponse)
    },
    async putSlot(slotId, body, rev) {
      return putResult(await call('PUT', slot(slotId), { body, rev, allow: [412] }))
    },
    async deleteSlot(slotId) {
      await call('DELETE', slot(slotId), { allow: [404] })
    },
    async getCalendar() {
      return ((await (await call('GET', '/v1/calendar')).json()) as { entries: CalendarEntry[] }).entries
    },
    async putCalendar(entries) {
      await call('PUT', '/v1/calendar', { body: { entries } })
    },
    async getProgress() {
      const res = await call('GET', '/v1/progress', { allow: [404] })
      if (res.status === 404) return null
      return { progress: ((await res.json()) as { progress: Progress }).progress, rev: revOf(res.headers.get('etag')) }
    },
    async putProgress(progress, rev) {
      return putResult(await call('PUT', '/v1/progress', { body: { progress }, rev, allow: [412] }))
    },
    async deleteMe() {
      await call('DELETE', '/v1/me')
    },
  }
}
