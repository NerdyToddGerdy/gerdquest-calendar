// Feedback from the game's Settings → Feedback form. Public and anonymous: no
// account, no IP, no user agent. The only personal data it can carry is an
// email address the player chose to include, and whether they are happy to be
// contacted about it. Messages are kept for FEEDBACK_TTL_DAYS and then deleted
// by DynamoDB. They are read only by the owner and never shared.
import { z } from 'zod'

export const FEEDBACK_KINDS = ['idea', 'problem', 'other'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

/** Longest message, in characters. */
export const FEEDBACK_MESSAGE_MAX = 1000
/** Largest request body the server reads. */
export const MAX_FEEDBACK_BYTES = 4096
/** Messages the whole form accepts per UTC day, so a flood can't run up storage or bury real messages. */
export const FEEDBACK_DAILY_CAP = 200
/** Quicker than this from opening the form to sending is a bot: answered as sent, but not kept. */
export const FEEDBACK_MIN_FILL_MS = 3000
/** How long a message is kept before DynamoDB deletes it. */
export const FEEDBACK_TTL_DAYS = 90

export const feedbackSchema = z
  .strictObject({
    kind: z.enum(FEEDBACK_KINDS),
    message: z.string().trim().min(1).max(FEEDBACK_MESSAGE_MAX),
    /** Only when the player ticked "Include my email". */
    email: z.email().max(254).optional(),
    /** Only with an email: the player said it's OK to reach out to them about this. */
    contactOk: z.boolean().optional(),
    /** The game's version, e.g. "0.49.0". */
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    /** Milliseconds from opening the form to sending it (bot check). */
    elapsedMs: z.int().min(0).max(86_400_000),
    /** A field people never see. Anything in it means a bot filled the form. */
    website: z.string().max(200).optional(),
  })
  .refine((f) => f.contactOk === undefined || f.email !== undefined, { message: 'contactOk needs an email' })

export type FeedbackRequest = z.infer<typeof feedbackSchema>

/** Is this a bot's submission (honeypot filled, or sent faster than a person could)? */
export const looksAutomated = (f: Pick<FeedbackRequest, 'website' | 'elapsedMs'>) => !!f.website || f.elapsedMs < FEEDBACK_MIN_FILL_MS

/** A stored message: one row per message under its UTC day, newest last. */
export interface FeedbackItem {
  pk: string
  sk: string
  kind: FeedbackKind
  message: string
  email?: string
  contactOk?: boolean
  version: string
  at: string
  ttl: number
}

export const feedbackDayKey = (isoDate: string) => `MSG#${isoDate}`
export const feedbackCapKey = (isoDate: string) => `CAP#${isoDate}`
