// Analytics (#21): anonymous daily counters, nothing else. The game sends one
// small event per thing that happened; the server adds 1 to a counter for the
// day. There is no player id, no IP, no user agent and no free text anywhere in
// this shape, and the server keeps none of them. Anything not listed here is
// refused, so a bug (or a curious caller) can't slip personal data in.
import { z } from 'zod'
import { campaignIdSchema } from '@gerdquest/api-types/common'


// A hero's content id (for example "wren" or "va_brannoc"), never the name a
// player sees. Same idea as a campaign id, plus underscores.
const heroIdSchema = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/)

/** Largest request body the server reads. A real event is under 100 bytes. */
export const MAX_EVENT_BYTES = 512

/** Days-played milestones worth counting. */
export const DAYS_PLAYED_MILESTONES = [3, 7, 14, 30, 60, 100] as const

/** Raw counter rows expire after about 13 months (seconds). */
export const EVENT_TTL_SECONDS = 400 * 24 * 60 * 60

export const analyticsEventSchema = z.discriminatedUnion('event', [
  /** Once per browser per local day: the count of a day's visits is its daily active players. */
  z.strictObject({ event: z.literal('visit') }),
  z.strictObject({ event: z.literal('campaign_started'), campaign: campaignIdSchema }),
  /** A run reached the end of its campaign's last page. */
  z.strictObject({ event: z.literal('campaign_finished'), campaign: campaignIdSchema }),
  /** A finished run was given 1–5 stars on its closing card (sent once per run, the first time). */
  z.strictObject({ event: z.literal('campaign_rated'), campaign: campaignIdSchema, stars: z.number().int().min(1).max(5) }),
  /** `week` is the page's week in its campaign (dayIndex / 7 + 1), not a date. */
  z.strictObject({ event: z.literal('page_completed'), campaign: campaignIdSchema, week: z.number().int().min(1).max(60) }),
  z.strictObject({
    event: z.literal('days_played'),
    days: z.union([z.literal(3), z.literal(7), z.literal(14), z.literal(30), z.literal(60), z.literal(100)]),
  }),
  z.strictObject({ event: z.literal('signed_in') }),
  /** A hero locked in at the confirm step: `start` of a campaign, or `carry_on` when the story hands over to another hero. */
  z.strictObject({ event: z.literal('hero_chosen'), campaign: campaignIdSchema, hero: heroIdSchema, how: z.enum(['start', 'carry_on']) }),
])

export type AnalyticsEvent = z.infer<typeof analyticsEventSchema>

/**
 * Names kept for later work (checkout #3, Discord #1). Nothing sends them and
 * the server refuses them until the schema above gains them.
 */
export const RESERVED_EVENTS = ['checkout_started', 'purchase_completed', 'discord_linked'] as const
export type ReservedEvent = (typeof RESERVED_EVENTS)[number]

/** The counter a validated event adds to, within its day: `<event>#<dimension>`. */
export function counterKey(e: AnalyticsEvent): string {
  switch (e.event) {
    case 'campaign_started':
    case 'campaign_finished':
      return `${e.event}#${e.campaign}`
    case 'campaign_rated':
      return `${e.event}#${e.campaign}#${e.stars}`
    case 'hero_chosen':
      return `${e.event}#${e.campaign}#${e.how}#${e.hero}`
    case 'page_completed':
      return `${e.event}#${e.campaign}#w${String(e.week).padStart(2, '0')}`
    case 'days_played':
      return `${e.event}#${String(e.days).padStart(3, '0')}`
    default:
      return `${e.event}#-`
  }
}

export const dayKey = (isoDate: string) => `DAY#${isoDate}`

// ---------- Campaign stats (ADR 0012, 0013): for the creator page ----------
//   GET /v1/admin/campaigns?days=N    admins: every campaign
//   GET /v1/creator/campaigns?days=N  creators: only the campaigns they own (CampaignOwnerSet from the studio)

/** Most days the stats may cover (counters expire after about 400). */
export const MAX_STATS_DAYS = 365

/** GET /v1/admin/campaigns?days=N (admin access token): each campaign's summed counters. */
export const statsQuerySchema = z.object({ days: z.coerce.number().int().min(1).max(MAX_STATS_DAYS).default(30) })

/** One campaign's counts over the days asked for. Counters are anonymous: these are runs and pages, not people. */
export interface CampaignStats {
  campaign: string
  started: number
  finished: number
  /** Pages played in those days, by any run of it, however old. */
  pages: number
  /** How many runs were rated, and their mean stars (1–5, one decimal; null when none). */
  ratings: number
  stars: number | null
  /** Pages played on each of those days, oldest first (for a trend line). */
  daily?: number[]
}

export interface CampaignStatsResponse {
  days: number
  campaigns: CampaignStats[]
}
