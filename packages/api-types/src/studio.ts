// Campaign studio API (ADR 0007): shapes shared by the creator page and the
// studio Lambda. Every route needs a Cognito access token from an account in
// the `creators` group (or `owners`, who also review). The creator is the
// token's `sub`, never anything sent here. The exception is testers: anyone
// signed in may list and read the drafts shared with their verified email
// address (read from Cognito with their own token), and nothing else.
//
// A draft is a whole campaign pack (engine packSchema) that may still have
// problems: saving never fails on them, the server lists them instead. A
// draft can be submitted for review only with none. An owner approves it,
// then publishes it with `npm run studio:publish` (their own AWS sign-in).
import { z } from 'zod'

/**
 * The studio's access levels, each a Cognito group and each including the ones
 * before it:
 * - creators: write campaigns of their own;
 * - editors (live editors): also edit the game's live campaigns (built-ins, ADR 0011);
 * - owners (shown as Admin): everything: every draft, review, approve, delete, share.
 * The admin group keeps the id `owners` so existing members keep their access.
 */
export const CREATORS_GROUP = 'creators'
export const EDITORS_GROUP = 'editors'
export const OWNERS_GROUP = 'owners'
export const STUDIO_GROUPS = [CREATORS_GROUP, EDITORS_GROUP, OWNERS_GROUP] as const
export type StudioGroup = (typeof STUDIO_GROUPS)[number]
/** Each level as people see it. */
export const STUDIO_GROUP_LABELS: Record<StudioGroup, string> = { creators: 'Creator', editors: 'Live editor', owners: 'Admin' }

/** What an account may do in the studio, from its groups. */
export function studioAccess(groups: readonly string[]): { creator: boolean; editor: boolean; admin: boolean } {
  const admin = groups.includes(OWNERS_GROUP)
  const editor = admin || groups.includes(EDITORS_GROUP)
  return { admin, editor, creator: editor || groups.includes(CREATORS_GROUP) }
}

/** Largest draft (the pack JSON) the server stores. */
export const MAX_DRAFT_BYTES = 2 * 1024 * 1024
/** Largest uploaded image, after the browser has resized it to WebP. */
export const MAX_IMAGE_BYTES = 1024 * 1024
/** Most drafts one creator may keep (a storage bound, not a creative one). */
export const MAX_DRAFTS_PER_CREATOR = 25
/** Most testers one draft may be shared with. */
export const MAX_TESTERS_PER_DRAFT = 20
/** Longest review note an owner can leave when sending a draft back. */
export const REVIEW_NOTE_MAX = 2000

/**
 * A campaign's place in its lifecycle, in order:
 * draft → submitted (needs review) → in_review → approved (ready to publish)
 * → published → taken_down. From review an admin may send it back as
 * `needs_fixes`, with a note; its creator fixes it and sends it again.
 */
export const DRAFT_STATUSES = ['draft', 'submitted', 'in_review', 'needs_fixes', 'approved', 'published', 'taken_down'] as const
export type DraftStatus = (typeof DRAFT_STATUSES)[number]

/** Each status as people see it. */
export const STATUS_LABELS: Record<DraftStatus, string> = {
  draft: 'Draft',
  submitted: 'Needs review',
  in_review: 'In review',
  needs_fixes: 'Needs fixes',
  approved: 'Ready to publish',
  published: 'Published',
  taken_down: 'Taken down',
}

/** Where a status sits in the lifecycle (for sorting): needs fixes sorts beside in review. */
export const STATUS_ORDER: Record<DraftStatus, number> = { draft: 0, submitted: 1, in_review: 2, needs_fixes: 3, approved: 4, published: 5, taken_down: 6 }

/** Statuses a creator may send for review from. */
export const SENDABLE: readonly DraftStatus[] = ['draft', 'needs_fixes']
/** Statuses an admin may approve from. */
export const APPROVABLE: readonly DraftStatus[] = ['submitted', 'in_review']
/** Statuses an admin may send back (as needs fixes) from. */
export const RETURNABLE: readonly DraftStatus[] = ['submitted', 'in_review', 'approved']

/** The version of a campaign that is live, as the studio recorded it when it was published. */
export interface PublishedRecord {
  campaignId: string
  /** ISO time it was published. */
  at: string
  free: boolean
}

/** Draft ids are made by the server: 22 url-safe characters. */
export const draftIdSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/)

/** An uploaded image's name: the SHA-256 of its bytes, hex. */
export const imageHashSchema = z.string().regex(/^[0-9a-f]{64}$/)

/** POST /v1/drafts: start a draft. */
export const createDraftSchema = z.strictObject({ title: z.string().trim().min(1).max(120) })

/**
 * PUT /v1/drafts/{id}: save the whole pack. `revision` is the one the editor
 * last read; a save from an older revision (another tab) is refused with 409.
 */
export const saveDraftSchema = z.strictObject({ revision: z.int().min(0), pack: z.record(z.string(), z.unknown()) })

/**
 * The wording of the rights statement a creator confirms before sending a
 * draft for review. Bump it whenever the statement's meaning changes, so each
 * recorded confirmation says which wording was agreed to.
 */
// 1 (0.58.0): "I own all of this campaign's content, or I have the rights to
//   publish it. It uses no characters, art, names or stories from other games,
//   books, films or shows, even renamed."
// 2 (0.58.1): "I have the rights to publish it. It uses no characters, art,
//   names or stories from other games, books, films or shows, even renamed,
//   without consent." Plus whether any of its pictures are AI-generated
//   (`aiArt`): "Campaigns with AI-generated art may be published free, but
//   won't be sold at this time."
export const RIGHTS_STATEMENT_VERSION = 2

/**
 * POST /v1/drafts/{id}/submit: the creator says whether any of its pictures
 * are AI-generated (`aiArt`), and confirms they have the rights to publish
 * everything in the
 * campaign (story, characters, names, pictures) or have the rights to publish
 * it. The server records which statement and when on the draft.
 */
export const submitDraftSchema = z.strictObject({ rights: z.strictObject({ confirmed: z.literal(true), version: z.literal(RIGHTS_STATEMENT_VERSION), aiArt: z.boolean() }) })

/** A creator's recorded rights confirmation: the statement's version and when. */
export interface RightsConfirmation {
  version: number
  /** ISO time it was confirmed (on sending for review). */
  at: string
  /** Whether any of its pictures are AI-generated (asked from version 2). Such a campaign may only be published free. */
  aiArt?: boolean
}

/**
 * Why a draft may not be published as a paid (not free) campaign, or null if
 * it may: AI-generated art isn't sold at this time, and a draft whose creator
 * never answered the AI question (sent before it was asked) counts as unknown.
 */
export function paidPublishProblem(rights: RightsConfirmation | undefined): string | null {
  if (rights?.aiArt === false) return null
  return rights?.aiArt ? 'its creator said it uses AI-generated art, which may only be published free' : 'its creator was never asked about AI-generated art (sent before 0.58.1), so it may only be published free until it is sent again'
}

/**
 * POST /v1/drafts/{id}/approve: the revision the admin saw. Refused with 409
 * `conflict` if the draft was saved since, so nothing is approved unseen.
 */
export const approveDraftSchema = z.strictObject({ revision: z.int().min(0) })

/** POST /v1/drafts/{id}/return: an owner sends a submitted draft back with a note (it becomes needs_fixes). */
export const returnDraftSchema = z.strictObject({ note: z.string().trim().min(1).max(REVIEW_NOTE_MAX) })

/** A published campaign's id, as the commerce catalog keys it. */
export const campaignIdSchema = z.string().regex(/^[a-z0-9-]{1,64}$/)

/** POST /v1/drafts/{id}/published: an admin published this approved draft (from the creator page or `studio:publish`). */
export const markPublishedSchema = z.strictObject({ campaignId: campaignIdSchema, free: z.boolean() })

/** POST /v1/drafts/{id}/taken-down: an admin archived (`down: true`) or restored its published campaign. */
export const takeDownSchema = z.strictObject({ down: z.boolean() })

/**
 * PUT /v1/drafts/{id}/testers: the whole list of email addresses the draft is
 * shared with (read and play-test only). Its creator, or an owner, sets it.
 */
export const setTestersSchema = z.strictObject({ testers: z.array(z.email().max(254)).max(MAX_TESTERS_PER_DRAFT) })

/** An email address as testers are stored and matched: trimmed, lower case. */
export const testerKey = (email: string) => email.trim().toLowerCase()

export interface TestersResponse {
  testers: string[]
}

/** A campaign copied from one stage's studio to another's (dev → prod): where, when, and which admin sent it. */
export interface StageCopy {
  stage: 'dev' | 'prod'
  at: string
  by?: string
  /** On `sentTo`: what the other stage did with it, once it says (none yet: on its way, or lost). */
  result?: PromotionResult
  /** Why it was refused, or what to fix there. */
  reason?: string
}

/** What the receiving stage did with a campaign sent on: waiting as Ready to publish, as Needs fixes, or refused. */
export type PromotionResult = 'ready' | 'needs_fixes' | 'refused'

export interface DraftSummary {
  id: string
  title: string
  status: DraftStatus
  /** Increases on every save. */
  revision: number
  /** Problems the pack had when last saved (engine pack checks). */
  problems: number
  /** ISO time of the last change. */
  updated: string
  /** The owner's note from the last time it was sent back, if any. */
  note?: string
  /** The version that is live, once published: it stays while a newer version is being written. */
  published?: PublishedRecord
  /** Only in a live editor's or admin's list: whether this draft is someone else's. */
  mine?: boolean
  /** Only for admins: the email address of the draft's creator, when the studio has seen it. */
  ownerEmail?: string
  /** Only for admins: the creator's account id (`sub`), to match drafts to people on the Admin tab. */
  owner?: string
  /** Only for admins: the campaign id it is published and counted under (from its last save), to show its analytics. */
  campaignId?: string
  /** Someone shared this draft with the caller to read and play-test; they can't change it. */
  shared?: boolean
  /** Who it is shared with: only for its creator and for owners. */
  testers?: string[]
  /** The rights confirmation from the last time it was sent for review: only for its creator and for owners. */
  rights?: RightsConfirmation
  /**
   * A built-in campaign's id (ADR 0011): the game's own campaign, seeded from
   * the repo with `npm run studio:seed`. Live editors and admins may edit it;
   * nobody else sees it, and it can't be deleted here.
   */
  builtIn?: string
  /** Sent on to the next stage's studio (`/promote`): on the stage it was sent from. */
  sentTo?: StageCopy
  /** Arrived from the previous stage's studio: on the stage it was sent to. */
  sentFrom?: StageCopy
}

export interface DraftListResponse {
  drafts: DraftSummary[]
  /** The caller is an admin: reviews (approves or sends back), and may change every draft. */
  reviewer: boolean
  /** The caller may edit the game's live campaigns (live editors and admins). */
  liveEditor?: boolean
  /** The caller may write drafts of their own (creators and owners); testers may only read what is shared with them. */
  creator: boolean
  /** Only for admins: the stage a published campaign can be sent on to (dev's studio sends to prod's). */
  promoteTo?: 'dev' | 'prod'
}

export interface DraftResponse {
  draft: DraftSummary
  pack: Record<string, unknown>
  /** Every problem the engine finds, as "path: message" lines. */
  problemList: string[]
}

export interface ImageResponse {
  /** The key to put in Day.image.key. */
  key: string
  /** False when the same picture was already uploaded. */
  created: boolean
}

export type StudioError =
  | 'already_creator'
  | 'no_email'
  | 'too_many_requests'
  | 'unauthorized'
  | 'not_creator'
  | 'not_owner'
  | 'not_found'
  | 'conflict'
  | 'has_problems'
  | 'rights_not_confirmed'
  | 'wrong_status'
  | 'too_many_drafts'
  | 'bad_image'
  | 'built_in'

export interface ErrorResponse {
  error: StudioError | 'bad_request' | 'too_large'
  detail?: string
}

/** The S3 key of an uploaded image; also the value of Day.image.key. */
export const imageKey = (hash: string) => `img/${hash}.webp`

/** PUT /v1/images/{hash}: the WebP bytes, base64. The server checks the hash, the size and that it is WebP. */
export const uploadImageSchema = z.strictObject({ data: z.base64() })

// Creator requests: a signed-in player who isn't a creator yet asks to become
// one ("Want to be a creator?" in the game's menu). One per account, keyed by
// its `sub`; the email comes from the account itself, never from the body.
// Admins see the pending ones on the creator page's Admin tab. Approving is
// two calls from there: the identity service grants the creators level, then
// the request is marked approved here (which removes it). Dismissing keeps a
// bare record (no message) so the same account isn't asked again and again.
//
//   POST /v1/creator-requests                 send (or re-read) my request
//   GET  /v1/creator-requests/mine            my request, if any
//   GET  /v1/admin/creator-requests           admins: the pending requests
//   PUT  /v1/admin/creator-requests/{sub}     admins: approve or dismiss one

/** Longest note a player may add to a creator request. */
export const CREATOR_REQUEST_MESSAGE_MAX = 500
/** Most pending requests kept at once (a storage bound against floods). */
export const MAX_PENDING_CREATOR_REQUESTS = 500

export const CREATOR_REQUEST_STATUSES = ['pending', 'dismissed'] as const
export type CreatorRequestStatus = (typeof CREATOR_REQUEST_STATUSES)[number]

/** POST /v1/creator-requests: an optional note on what they'd like to write. */
export const sendCreatorRequestSchema = z.strictObject({ message: z.string().trim().max(CREATOR_REQUEST_MESSAGE_MAX).optional() })

/** PUT /v1/admin/creator-requests/{sub}: an admin's decision. */
export const decideCreatorRequestSchema = z.strictObject({ decision: z.enum(['approved', 'dismissed']) })

/** An account id (Cognito `sub`) in a path. */
export const accountSubSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)

/** What the player sees of their own request. */
export interface MyCreatorRequest {
  status: CreatorRequestStatus
  /** ISO time it was sent. */
  at: string
}

export interface MyCreatorRequestResponse {
  request: MyCreatorRequest | null
}

/** A pending request, as admins see it. */
export interface CreatorRequest {
  sub: string
  email: string
  message?: string
  /** ISO time it was sent. */
  at: string
}

export interface CreatorRequestsResponse {
  requests: CreatorRequest[]
}
