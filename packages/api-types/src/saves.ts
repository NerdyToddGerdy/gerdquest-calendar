// Saves API (#2, ADR 0004): the request and response shapes shared by the game
// and the saves Lambda. Every route but health needs a Cognito access token;
// the server keys all data by the token's `sub`, never by anything sent here.
//
// Concurrency: slots and progress carry a `rev`. Reads return it as an ETag;
// writes send it back in `If-Match` ("0" to create). A stale rev gets 412
// with the current meta, so a phone and a laptop never silently overwrite
// each other.
import { z } from 'zod'

/** Largest save the server accepts, as raw JSON (gzipped at rest, ADR 0004). */
export const MAX_SLOT_BYTES = 256 * 1024
export const MAX_PROGRESS_BYTES = 64 * 1024
export const MAX_SETTINGS_BYTES = 8 * 1024
export const MAX_CALENDAR_ENTRIES = 2000

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const isoDate = z.string().regex(ISO_DATE)

/** Slot ids are `<campaignId>-<startDate>` (save.ts `slotIdFor`). */
export const slotIdSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}-\d{4}-\d{2}-\d{2}$/)
export const campaignIdSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/)

export const slotIdFor = (campaignId: string, startDate: string) => `${campaignId}-${startDate}`

/** What a slot listing shows, without the save itself. */
export const slotMetaSchema = z.strictObject({
  slotId: slotIdSchema,
  campaignId: campaignIdSchema,
  startDate: isoDate,
  heroName: z.string().max(80),
  /** Client clock (ms) of the last change; drives last-write-wins on the device. */
  updated: z.int().nonnegative(),
  /** Server revision, starting at 1. */
  rev: z.int().positive(),
})
export type SlotMeta = z.infer<typeof slotMetaSchema>

/** The save itself: a v2 `StoredState` (engine/saveFormat.ts). The server checks only its envelope. */
export const storedStateSchema = z.looseObject({
  version: z.literal(2),
  campaignId: campaignIdSchema,
  startDate: isoDate,
  jrnl: z.looseObject({}),
})

export const putSlotSchema = z.strictObject({
  heroName: z.string().max(80),
  updated: z.int().nonnegative(),
  state: storedStateSchema,
})
export type PutSlot = z.infer<typeof putSlotSchema>

export interface ListSlotsResponse {
  slots: SlotMeta[]
}
export interface GetSlotResponse {
  meta: SlotMeta
  state: z.infer<typeof storedStateSchema>
}
export interface WriteResponse {
  rev: number
}
/** 412 body: what the server has now, so the client can decide. */
export interface ConflictResponse {
  error: 'conflict'
  rev: number
  meta?: SlotMeta
}

export const calendarEntrySchema = z.strictObject({
  id: z.string().min(1).max(64),
  date: isoDate,
  text: z.string().max(500),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
})
export const putCalendarSchema = z.strictObject({
  entries: z.array(calendarEntrySchema).max(MAX_CALENDAR_ENTRIES),
})
export type CalendarBody = z.infer<typeof putCalendarSchema>

/** IANA zone the server will use as the player's clock (page release, #3). */
export const timezoneSchema = z
  .string()
  .max(64)
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz })
      return true
    } catch {
      return false
    }
  }, 'unknown time zone')

export const putSettingsSchema = z.strictObject({
  timezone: timezoneSchema,
  prefs: z.record(z.string().max(64), z.union([z.string().max(256), z.number(), z.boolean(), z.null()])),
})
export type SettingsBody = z.infer<typeof putSettingsSchema>

/** Desk progress (engine/progress.ts `Progress`); the server checks only its envelope. */
export const putProgressSchema = z.strictObject({
  progress: z.looseObject({ version: z.literal(1) }),
})
export type ProgressBody = z.infer<typeof putProgressSchema>

export interface ErrorResponse {
  error: 'unauthorized' | 'not_found' | 'bad_request' | 'too_large' | 'conflict' | 'rev_required' | 'not_implemented'
  detail?: string
}
