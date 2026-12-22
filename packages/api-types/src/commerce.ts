// Commerce API (#3, ADR 0005): shapes shared by the game and the commerce
// Lambda. Step 2 is date release: the server hands out a paid campaign's pages
// only as each one unlocks, and only to a player who owns it.
//
// Every route but health needs a Cognito access token. The player comes only
// from the token's `sub`, never from anything sent here.
//
// A run of a paid campaign is registered once, when it starts: the server keeps
// its start date and accepts only a date the app would offer that day, so a
// made-up early start can't unlock pages. Pages are then asked for by start
// date, and the server checks today's date in the player's time zone.
import { z } from 'zod'
import { campaignIdSchema, isoDate } from '@gerdquest/api-types/common'

export { campaignIdSchema }

/** An IANA time zone name, e.g. "America/Denver" (checked again by the server against Intl). */
export const timeZoneSchema = z.string().min(1).max(64).regex(/^[A-Za-z0-9_+\-/]+$/)

/** POST /v1/packs/{campaignId}/runs: start a run. */
export const registerRunSchema = z.strictObject({ startDate: isoDate, tz: timeZoneSchema })
export type RegisterRun = z.infer<typeof registerRunSchema>

export interface RunResponse {
  campaignId: string
  startDate: string
  /** False when this run was already registered (the call is idempotent). */
  created: boolean
}

/**
 * GET /v1/packs/{campaignId}/pages?start=<startDate>&tz=<zone>: query string.
 * Without `start` (choosing a campaign, before any run exists) the server
 * sends no pages at all: just the catalog entry, heroes and the page dates.
 */
export const pagesQuerySchema = z.object({ start: isoDate.optional(), tz: timeZoneSchema })

/** Most runs one player may register per campaign (the server's storage bound, not a game rule). */
export const MAX_RUNS_PER_CAMPAIGN = 50

/**
 * The catalog-entry fields the public catalog shows: what a Bookshop card
 * needs, and never anything from inside the story (no heroes, start items,
 * loot or pages).
 */
export const LISTING_FIELDS = ['id', 'title', 'blurb', 'credits', 'rulesetId', 'pageCount', 'chaptersWritten', 'chaptersPlanned', 'season', 'rewards', 'theme'] as const

/** One campaign in the public catalog (GET /v1/catalog). */
export interface CatalogListing {
  /** The catalog entry, cut down to LISTING_FIELDS (the app checks it before showing it). */
  entry: unknown
  /** Everyone may play it, with an account. */
  free: boolean
  /**
   * The Bookshop cover: a picture on the image host (`img/<sha256>.webp`), the
   * studio's upload or the campaign's first page picture. None: the card draws
   * its theme's scene. Beside `entry`, not in it, so older apps ignore it.
   */
  cover?: { key: string; alt: string }
}
/** GET /v1/catalog: every campaign offered, for the Bookshop. Public: no sign-in, the same for everyone. */
export interface CatalogResponse {
  campaigns: CatalogListing[]
}

/** GET /v1/library: the server campaigns this player may play. */
export interface LibraryEntry {
  /** The campaign's catalog entry (engine CampaignEntry; the app validates it with entrySchema). */
  entry: unknown
  /** Content version of the pack the server releases from. */
  version: string
  /** Why the player has it. */
  access: 'free' | 'owned'
  /** Archived: no longer offered to new players. This player keeps it (they bought it, or have a run of it). */
  archived?: boolean
}
export interface LibraryResponse {
  campaigns: LibraryEntry[]
}

// ---------- Publishing and archiving (ADR 0012): admins only, from the creator page ----------
//   GET  /v1/admin/packs                         what's published here, archived included
//   POST /v1/admin/packs                         publish a whole pack (an approved studio draft)
//   POST /v1/admin/packs/{campaignId}/archive    archive it, or offer it again
// Each needs an access token from the admin group (`owners`).

/** Largest pack the page may send (the studio's draft limit, with room for the wrapper). */
export const MAX_PUBLISH_BYTES = 2 * 1024 * 1024 + 4096

/** POST /v1/admin/packs: the pack, and whether everyone may play it free (otherwise only owners, once sold). */
export const publishPackSchema = z.strictObject({ pack: z.record(z.string(), z.unknown()), free: z.boolean() })
export type PublishPackRequest = z.infer<typeof publishPackSchema>

export interface PublishPackResponse {
  campaignId: string
  version: string
  /** The version it replaced, if it was published before. */
  previous: string | null
  /** Still archived (publishing a new version never brings an archived campaign back). */
  archived: boolean
}

/** POST /v1/admin/packs/{campaignId}/archive */
export const archivePackSchema = z.strictObject({ archived: z.boolean() })

/** One published campaign, as the Published tables list it. */
export interface PublishedCampaign {
  campaignId: string
  title: string
  version: string
  free: boolean
  /** ISO time it was last published. */
  updated: string
  /** ISO time it was archived, or null while it's offered. */
  archived: string | null
}
export interface PublishedResponse {
  published: PublishedCampaign[]
}

export interface ErrorResponse {
  error: 'unauthorized' | 'not_found' | 'bad_request' | 'not_owned' | 'no_run' | 'bad_start' | 'too_many_runs' | 'archived' | 'forbidden' | 'pack_problems'
  detail?: string
  /** pack_problems: what to fix, one per line. */
  problems?: string[]
}
