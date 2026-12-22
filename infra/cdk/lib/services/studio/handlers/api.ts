import { createHash, randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import {
  accountSubSchema,
  approveDraftSchema,
  APPROVABLE,
  markPublishedSchema,
  RETURNABLE,
  SENDABLE,
  takeDownSchema,
  createDraftSchema,
  decideCreatorRequestSchema,
  MAX_PENDING_CREATOR_REQUESTS,
  sendCreatorRequestSchema,
  type CreatorRequestsResponse,
  type MyCreatorRequestResponse,
  draftIdSchema,
  studioAccess,
  imageHashSchema,
  imageKey,
  MAX_DRAFT_BYTES,
  MAX_DRAFTS_PER_CREATOR,
  MAX_IMAGE_BYTES,
  returnDraftSchema,
  RIGHTS_STATEMENT_VERSION,
  saveDraftSchema,
  setTestersSchema,
  submitDraftSchema,
  testerKey,
  uploadImageSchema,
  type DraftListResponse,
  type DraftResponse,
  type DraftSummary,
  type ErrorResponse,
  type ImageResponse,
  type TestersResponse,
} from '@gerdquest/api-types/studio';
import { responses, subOf, type Result } from '../../../shared/http.js';
import { builtInProblems, isWebp, packProblems } from '../checks.js';
import { cognitoEmailOf, type EmailOf } from '../emails.js';
import { groupsOf } from '../../../shared/groups.js';
import { busAnnouncer, type Announce } from '../announce.js';
import { BUILT_IN_OWNER, isPendingOwner, pendingOwner, studioRepository, type DraftRow, type StudioRepository } from '../repository.js';
import { draftKey, dropQuietly, s3StudioStore, type PackRef, type StudioStore } from '../store.js';
import { sources, type Events } from '../../../shared/contracts.js';

// Studio API (ADR 0007): drafts of campaign packs and their page images. The
// access levels (Cognito groups, each including the ones before it; see
// `studioAccess` in api-types):
//
// - Creators (`creators`) see and change only their own drafts, and may share
//   one with testers by email address. Anyone signed in whose verified address
//   is on that list may list and read it, and so play-test it, but never change
//   it or see who else it is shared with.
// - Live editors (`editors`) may also read, edit and send for review the game's
//   live campaigns (ADR 0011): drafts owned by no account (BUILT_IN_OWNER),
//   seeded by `npm run studio:seed`. Their checks add `builtInProblems`:
//   nothing players' saved runs rely on may move or disappear. They can't be
//   deleted here, by anyone.
// - Admins (`owners`) may do everything: see, edit, send, share and delete
//   every draft, and approve or send back what was sent for review.
// - Saving never fails on pack problems; it stores them. Submitting needs none,
//   and the confirmation that the sender has the rights to publish it, with
//   whether it uses AI-generated art (`submitDraftSchema`), recorded on the
//   draft. AI art may only be published free (`paidPublishProblem`). Any save
//   after a submit or approval puts the draft back to `draft`, so an approved
//   pack is always exactly what was reviewed (approving names the revision). A draft sent back as
//   `needs_fixes` stays so through saves, until its creator sends it again.
// - The lifecycle (api-types DRAFT_STATUSES): draft → submitted (needs review)
//   → in_review (an admin opened it) → approved (ready to publish) →
//   published → taken_down, or back from review as needs_fixes with a note.
// - Publishing itself is the commerce service's (the creator page calls it, or
//   `npm run studio:publish`); an admin then records it here (`/published`,
//   `/taken-down`), so creators see the true status. Each publish announces
//   who owns the campaign (CampaignOwnerSet) for creator-visible analytics.
// - Creator requests: anyone signed in who isn't a creator may ask to become
//   one (one pending request per account; the email is the account's own).
//   Admins list the pending ones and approve (after granting the creators
//   level through the identity service, from the creator page) or dismiss.

type Event = APIGatewayProxyEventV2WithJWTAuthorizer;

const { json, fail, readBody } = responses<ErrorResponse['error']>({ 'cache-control': 'private, no-store' });

export interface Deps {
  repo: StudioRepository;
  store: StudioStore;
  now?: () => Date;
  newId?: () => string;
  emailOf: EmailOf;
  /** Announces a published campaign's owner on the bus (CampaignOwnerSet); null owner for a built-in. */
  announceOwner?: Announce;
  /** Sending a published campaign on to the next stage's studio (dev → prod); absent on a stage that sends nothing on. */
  promote?: Promoter;
}

/** How this stage sends a campaign on (CampaignPromoted). */
export interface Promoter {
  from: 'dev' | 'prod';
  to: 'dev' | 'prod';
  /** This stage's image host, where the next stage fetches the pictures. */
  assetsUrl: string;
  /** A short-lived link to a draft's pack. */
  packUrl: (draft: PackRef) => Promise<string>;
  send: (detail: Events['CampaignPromoted']) => Promise<void>;
}

/** How long a caller's email address is remembered by a warm Lambda (ms). */
const EMAIL_TTL_MS = 5 * 60_000;

const bearer = (event: Event): string | null => {
  const h = event.headers?.authorization ?? event.headers?.Authorization;
  return h?.replace(/^Bearer\s+/i, '') || null;
};

/** What a tester may know about a draft: no review note, nor who else has it. */
const sharedSummary = (d: DraftRow): DraftSummary => ({ id: d.id, title: d.title, status: d.status, revision: d.revision, problems: d.problems, updated: d.updated, shared: true, ...(d.published ? { published: d.published } : {}) });

const summary = (d: DraftRow, sub?: string, admin = false): DraftSummary => ({
  id: d.id,
  title: d.title,
  status: d.status,
  revision: d.revision,
  problems: d.problems,
  updated: d.updated,
  ...(d.note ? { note: d.note } : {}),
  ...(d.published ? { published: d.published } : {}),
  ...(sub !== undefined ? { mine: d.owner === sub } : {}),
  testers: d.testers ?? [],
  ...(d.rights ? { rights: d.rights } : {}),
  ...(d.builtIn ? { builtIn: d.builtIn } : {}),
  ...(admin && d.ownerEmail ? { ownerEmail: d.ownerEmail } : {}),
  ...(admin && d.owner !== BUILT_IN_OWNER ? { owner: d.owner } : {}),
  ...(admin && (d.campaignId ?? d.builtIn) ? { campaignId: d.campaignId ?? d.builtIn } : {}),
  ...(d.sentTo ? { sentTo: d.sentTo } : {}),
  ...(d.sentFrom ? { sentFrom: d.sentFrom } : {}),
});

export function makeHandler({ repo, store, emailOf, announceOwner = async () => {}, promote, now = () => new Date(), newId = () => randomBytes(16).toString('base64url') }: Deps) {
  const at = () => now().toISOString();
  const emails = new Map<string, { email: string | null; until: number }>();

  async function route(event: Event, sub: string, { admin, editor, creator }: ReturnType<typeof studioAccess>): Promise<Result> {
    /** The caller's verified email address, asked of Cognito at most every few minutes. */
    const myEmail = async (): Promise<string | null> => {
      const known = emails.get(sub);
      if (known && known.until > now().getTime()) return known.email;
      const token = bearer(event);
      const email = token ? await emailOf(token) : null;
      emails.set(sub, { email, until: now().getTime() + EMAIL_TTL_MS });
      return email;
    };
    const sharedWithMe = async (d: DraftRow) => !!d.testers?.length && d.owner !== sub && d.testers.includes((await myEmail()) ?? '');
    let id = '';
    if (event.pathParameters?.id !== undefined) {
      const p = draftIdSchema.safeParse(event.pathParameters.id);
      if (!p.success) return fail(400, 'bad_request', 'bad draft id');
      id = p.data;
    }
    /** May the caller read and change this draft? Their own; live campaigns for live editors; everything for admins. */
    const mayEdit = (d: DraftRow) => d.owner === sub || admin || (editor && !!d.builtIn);
    /** The draft, if the caller may change it. */
    const editable = async (): Promise<DraftRow | Result> => {
      const d = await repo.get(id);
      return d && creator && mayEdit(d) ? d : fail(404, 'not_found');
    };
    const isRow = (x: DraftRow | Result): x is DraftRow => typeof x === 'object' && x !== null && 'owner' in x;
    /** A draft with its pack. A save may replace the pack between the two reads: then the row names the new one. */
    const withPack = async (d: DraftRow): Promise<{ d: DraftRow; pack: Record<string, unknown> }> => {
      const pack = await store.getPack(d);
      if (pack) return { d, pack };
      const now = await repo.get(d.id);
      return now && now.packKey !== d.packKey ? { d: now, pack: (await store.getPack(now)) ?? {} } : { d, pack: {} };
    };
    /** Every problem with a draft's pack; for a built-in campaign, also what it would break for players. */
    const problemsOf = async (d: Pick<DraftRow, 'builtIn'>, pack: unknown): Promise<string[]> => {
      const out = await packProblems(pack, (h) => repo.hasImage(h));
      if (d.builtIn) {
        const live = await store.getLive(d.builtIn);
        if (live) out.push(...builtInProblems(live, pack));
      }
      return out;
    };

    switch (event.routeKey) {
      case 'GET /v1/drafts': {
        const all = await repo.list();
        // A campaign sent here from another stage before its creator signed in here becomes theirs now.
        if (all.some((d) => isPendingOwner(d.owner))) {
          const me = await myEmail();
          for (const d of me ? all.filter((x) => x.owner === pendingOwner(me)) : []) {
            await repo.setOwner(d.id, sub, me!);
            Object.assign(d, { owner: sub, ownerEmail: me });
          }
        }
        const shown = creator ? all.filter(mayEdit) : [];
        // Note the caller's address on their own drafts that don't have it yet, so admins can see whose they are.
        const unnamed = shown.filter((d) => d.owner === sub && !d.ownerEmail);
        const me = unnamed.length ? await myEmail() : null;
        if (me) for (const d of unnamed) await repo.setOwnerEmail(d.id, (d.ownerEmail = me));
        const email = all.some((d) => d.testers?.length) ? await myEmail() : null;
        const shared = email ? all.filter((d) => d.owner !== sub && !shown.includes(d) && d.testers?.includes(email)) : [];
        const byNewest = (a: DraftRow, b: DraftRow) => b.updated.localeCompare(a.updated);
        const drafts = [...shown.sort(byNewest).map((d) => summary(d, editor ? sub : undefined, admin)), ...shared.sort(byNewest).map(sharedSummary)];
        return json(200, { drafts, reviewer: admin, liveEditor: editor, creator, ...(admin && promote ? { promoteTo: promote.to } : {}) } satisfies DraftListResponse);
      }

      case 'POST /v1/drafts': {
        const body = readBody(event, createDraftSchema, 4096);
        if (!body.ok) return body.result;
        // Built-ins an account owns (studio:adopt) don't count against its limit.
        const mine = (await repo.list()).filter((d) => d.owner === sub && !d.builtIn).length;
        if (mine >= MAX_DRAFTS_PER_CREATOR) return fail(429, 'too_many_drafts', `at most ${MAX_DRAFTS_PER_CREATOR}`);
        const pack = { title: body.value.title };
        const problems = await packProblems(pack, (h) => repo.hasImage(h));
        const email = await myEmail();
        const row: DraftRow = { id: newId(), owner: sub, title: body.value.title, status: 'draft', revision: 0, problems: problems.length, updated: at(), ...(email ? { ownerEmail: email } : {}) };
        row.packKey = await store.putPack(row.id, pack);
        await repo.create(row);
        return json(201, { draft: summary(row), pack, problemList: problems } satisfies DraftResponse);
      }

      case 'GET /v1/drafts/{id}': {
        const found = await repo.get(id);
        const mayRead = found && creator && mayEdit(found);
        const tester = found && !mayRead && (await sharedWithMe(found));
        if (!found || !(mayRead || tester)) return fail(404, 'not_found');
        const { d: row, pack } = await withPack(found);
        const problems = await problemsOf(row, pack);
        return json(200, { draft: tester ? sharedSummary(row) : summary(row), pack, problemList: problems } satisfies DraftResponse);
      }

      case 'PUT /v1/drafts/{id}/testers': {
        const body = readBody(event, setTestersSchema, 16_384);
        if (!body.ok) return body.result;
        // Whoever may change it: sharing never changes the pack, so it needn't be reviewed.
        const d = await editable();
        if (!isRow(d)) return d;
        const testers = [...new Set(body.value.testers.map(testerKey))].sort();
        if (!(await repo.setTesters(id, testers))) return fail(404, 'not_found');
        return json(200, { testers } satisfies TestersResponse);
      }

      case 'PUT /v1/drafts/{id}': {
        const body = readBody(event, saveDraftSchema, MAX_DRAFT_BYTES);
        if (!body.ok) return body.result;
        const d = await editable();
        if (!isRow(d)) return d;
        if (d.revision !== body.value.revision) return fail(409, 'conflict', `the draft is at revision ${d.revision}`);
        const { pack } = body.value;
        const problems = await problemsOf(d, pack);
        const title = typeof pack.title === 'string' && pack.title.trim() ? pack.title.trim().slice(0, 120) : d.title;
        // The pack goes first, under a name of its own: it counts only once the row names it, so a save that loses the race changes nothing.
        const packKey = await store.putPack(id, pack);
        const campaignId = typeof pack.id === 'string' && /^[a-z0-9-]{1,64}$/.test(pack.id) ? pack.id : undefined;
        // Sent back for fixes: it stays so (with its note) until it is sent again. Anything else is a draft again.
        const saved = await repo.save(id, d.revision, { title, problems: problems.length, updated: at(), status: d.status === 'needs_fixes' ? 'needs_fixes' : 'draft', campaignId, packKey });
        await dropQuietly(store, saved ? d : { id, packKey });
        if (!saved) return fail(409, 'conflict', 'saved from another tab; reload it');
        return json(200, { draft: summary(saved), pack, problemList: problems } satisfies DraftResponse);
      }

      case 'DELETE /v1/drafts/{id}': {
        const d = await editable();
        if (!isRow(d)) return d;
        if (d.builtIn) return fail(403, 'built_in', 'a built-in campaign stays in the studio');
        await repo.remove(id);
        await store.deletePack(id);
        return { statusCode: 204 };
      }

      case 'POST /v1/drafts/{id}/submit': {
        const d = await editable();
        if (!isRow(d)) return d;
        // The creator must confirm they own it or have the rights to publish it (the dialog on the creator page).
        const confirmation = readBody(event, submitDraftSchema, 1024);
        if (!confirmation.ok) return fail(400, 'rights_not_confirmed', 'confirm you have the rights to publish this campaign, and say whether it uses AI-generated art');
        const problems = await problemsOf(d, (await store.getPack(d)) ?? {});
        if (problems.length) return fail(422, 'has_problems', `${problems.length} problem${problems.length === 1 ? '' : 's'} to fix first`);
        const rights = { version: RIGHTS_STATEMENT_VERSION, at: at(), aiArt: confirmation.value.rights.aiArt };
        if (!(await repo.setStatus(id, SENDABLE, 'submitted', at(), undefined, rights, undefined, d.revision))) return fail(409, 'wrong_status', `it is ${d.status}, or was just saved again`);
        return json(200, { draft: summary({ ...d, status: 'submitted', updated: at(), rights }) });
      }

      case 'POST /v1/drafts/{id}/approve':
      case 'POST /v1/drafts/{id}/return': {
        if (!admin) return fail(403, 'not_owner');
        const approve = event.routeKey.endsWith('/approve');
        let note: string | undefined;
        let revision: number | undefined;
        if (approve) {
          const body = readBody(event, approveDraftSchema, 256);
          if (!body.ok) return fail(400, 'bad_request', 'say which revision was reviewed (reload the page)');
          revision = body.value.revision;
        } else {
          const body = readBody(event, returnDraftSchema, 8192);
          if (!body.ok) return body.result;
          note = body.value.note;
        }
        const d = await editable();
        if (!isRow(d)) return d;
        const changed = () => fail(409, 'conflict', `it was changed since you loaded it (now revision ${d.revision}); review it again first`);
        if (revision !== undefined && APPROVABLE.includes(d.status) && d.revision !== revision) return changed();
        const ok = approve ? await repo.setStatus(id, APPROVABLE, 'approved', at(), '', undefined, undefined, revision) : await repo.setStatus(id, RETURNABLE, 'needs_fixes', at(), note);
        if (!ok) return fail(409, 'wrong_status', `it is ${d.status}`);
        return { statusCode: 204 };
      }

      case 'POST /v1/drafts/{id}/review': {
        // An admin opened it (or chose Start review): it is in review now.
        if (!admin) return fail(403, 'not_owner');
        const d = await editable();
        if (!isRow(d)) return d;
        if (d.status === 'in_review') return { statusCode: 204 };
        if (!(await repo.setStatus(id, ['submitted'], 'in_review', at()))) return fail(409, 'wrong_status', `it is ${d.status}`);
        return { statusCode: 204 };
      }

      case 'POST /v1/drafts/{id}/published': {
        // Recorded after the commerce service published it: the approved pack is the live one now.
        if (!admin) return fail(403, 'not_owner');
        const body = readBody(event, markPublishedSchema, 1024);
        if (!body.ok) return body.result;
        const d = await editable();
        if (!isRow(d)) return d;
        const published = { campaignId: body.value.campaignId, at: at(), free: body.value.free };
        if (!(await repo.setStatus(id, ['approved', 'published', 'taken_down'], 'published', at(), undefined, undefined, published))) return fail(409, 'wrong_status', `it is ${d.status}`);
        await announceOwner({ campaignId: published.campaignId, owner: d.owner === BUILT_IN_OWNER ? null : d.owner });
        return json(200, { draft: summary({ ...d, status: 'published', updated: at(), published }) });
      }

      case 'POST /v1/drafts/{id}/promote': {
        // Send a campaign published here on to the next stage's studio, where it arrives ready to publish.
        if (!admin) return fail(403, 'not_owner');
        if (!promote) return fail(404, 'not_found', 'this stage sends nothing on');
        const d = await editable();
        if (!isRow(d)) return d;
        if (d.builtIn) return fail(409, 'built_in', 'a built-in campaign ships with the game');
        const campaignId = d.published?.campaignId ?? d.campaignId;
        if (d.status !== 'published' || !campaignId) return fail(409, 'wrong_status', `it is ${d.status}: only a campaign published here is sent on`);
        const by = await myEmail();
        const sentTo = { stage: promote.to, at: at(), ...(by ? { by } : {}) };
        await promote.send({
          from: promote.from,
          to: promote.to,
          draftId: id,
          campaignId,
          title: d.title,
          ownerEmail: d.ownerEmail ?? null,
          by: sentTo.by ?? null,
          rights: d.rights ?? null,
          packUrl: await promote.packUrl(d),
          assetsUrl: promote.assetsUrl,
          at: sentTo.at,
        });
        await repo.setSent(id, 'sentTo', sentTo);
        return json(200, { draft: summary({ ...d, sentTo }, sub, admin) });
      }

      case 'POST /v1/drafts/{id}/taken-down': {
        // Recorded after the catalog archived (or restored) its published campaign.
        if (!admin) return fail(403, 'not_owner');
        const body = readBody(event, takeDownSchema, 1024);
        if (!body.ok) return body.result;
        const d = await editable();
        if (!isRow(d)) return d;
        const [from, to] = body.value.down ? (['published', 'taken_down'] as const) : (['taken_down', 'published'] as const);
        if (d.status === to) return { statusCode: 204 };
        if (!(await repo.setStatus(id, [from], to, at()))) return fail(409, 'wrong_status', `it is ${d.status}`);
        return { statusCode: 204 };
      }

      case 'PUT /v1/images/{hash}': {
        const hash = imageHashSchema.safeParse(event.pathParameters?.hash);
        if (!hash.success) return fail(400, 'bad_request', 'bad image hash');
        // Room for the base64 of a slightly-too-big file, so it gets a clear 413 below.
        const body = readBody(event, uploadImageSchema, Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 4096);
        if (!body.ok) return body.result;
        const bytes = new Uint8Array(Buffer.from(body.value.data, 'base64'));
        if (bytes.length > MAX_IMAGE_BYTES) return fail(413, 'too_large', `limit ${MAX_IMAGE_BYTES} bytes`);
        if (!isWebp(bytes)) return fail(422, 'bad_image', 'not a WebP image');
        if (createHash('sha256').update(bytes).digest('hex') !== hash.data) return fail(422, 'bad_image', "the bytes don't match the hash");
        const key = imageKey(hash.data);
        if (await repo.hasImage(hash.data)) return json(200, { key, created: false } satisfies ImageResponse);
        await store.putImage(key, bytes);
        const created = await repo.addImage(hash.data, sub, at());
        return json(created ? 201 : 200, { key, created } satisfies ImageResponse);
      }

      case 'POST /v1/creator-requests': {
        if (creator) return fail(409, 'already_creator');
        const body = readBody(event, sendCreatorRequestSchema, 4096);
        if (!body.ok) return body.result;
        const mine = await repo.getRequest(sub);
        // Already asked (or dismissed): say so, without asking again.
        if (mine) return json(200, { request: { status: mine.status, at: mine.at } } satisfies MyCreatorRequestResponse);
        const all = await repo.listRequests();
        if (all.filter((r) => r.status === 'pending').length >= MAX_PENDING_CREATOR_REQUESTS) return fail(429, 'too_many_requests', 'too many requests waiting');
        const email = await myEmail();
        if (!email) return fail(422, 'no_email', 'this account has no verified email address');
        const message = body.value.message || undefined;
        await repo.putRequest({ sub, email, at: at(), status: 'pending', ...(message ? { message } : {}) });
        return json(201, { request: { status: 'pending', at: at() } } satisfies MyCreatorRequestResponse);
      }

      case 'GET /v1/creator-requests/mine': {
        const mine = await repo.getRequest(sub);
        return json(200, { request: mine ? { status: mine.status, at: mine.at } : null } satisfies MyCreatorRequestResponse);
      }

      case 'GET /v1/admin/creator-requests': {
        if (!admin) return fail(403, 'not_owner');
        const pending = (await repo.listRequests()).filter((r) => r.status === 'pending').sort((a, b) => a.at.localeCompare(b.at));
        return json(200, { requests: pending.map(({ sub: s, email, message, at: when }) => ({ sub: s, email, at: when, ...(message ? { message } : {}) })) } satisfies CreatorRequestsResponse);
      }

      case 'PUT /v1/admin/creator-requests/{sub}': {
        if (!admin) return fail(403, 'not_owner');
        const who = accountSubSchema.safeParse(event.pathParameters?.sub);
        if (!who.success) return fail(400, 'bad_request', 'bad account id');
        const body = readBody(event, decideCreatorRequestSchema, 1024);
        if (!body.ok) return body.result;
        const r = await repo.getRequest(who.data);
        if (!r || r.status !== 'pending') return fail(404, 'not_found');
        if (body.value.decision === 'approved') await repo.removeRequest(who.data);
        else if (!(await repo.dismissRequest(who.data, at()))) return fail(409, 'wrong_status');
        return { statusCode: 204 };
      }

      case 'DELETE /v1/me': {
        // Account deletion: the creator's drafts go, and their address comes
        // off every draft shared with them. Uploaded images stay (a published
        // campaign may show them); they hold no personal data.
        const all = await repo.list();
        for (const d of all.filter((x) => x.owner === sub)) {
          // A built-in campaign the account owned (studio:adopt) goes back to the game: it is never deleted.
          if (d.builtIn) {
            await repo.setOwner(d.id, BUILT_IN_OWNER);
            await announceOwner({ campaignId: d.builtIn, owner: null });
            continue;
          }
          // A published campaign stays published, but nobody owns its numbers now.
          if (d.published) await announceOwner({ campaignId: d.published.campaignId, owner: null });
          await repo.remove(d.id);
          await store.deletePack(d.id);
        }
        const email = all.some((d) => d.owner !== sub && d.testers?.length) ? await myEmail() : null;
        for (const d of all.filter((x) => x.owner !== sub && email && x.testers?.includes(email))) {
          await repo.setTesters(d.id, d.testers!.filter((t) => t !== email));
        }
        // A creator request carries their address (and maybe a note): it goes too.
        await repo.removeRequest(sub);
        return { statusCode: 204 };
      }

      default:
        return fail(404, 'not_found');
    }
  }

  return async function handler(event: Event): Promise<Result> {
    if (event.routeKey === 'GET /v1/health') return json(200, { ok: true });
    const sub = subOf(event);
    if (!sub) return fail(401, 'unauthorized');
    const groups = groupsOf(event);
    const access = studioAccess(groups);
    // Anyone may delete what they have here, invited or not (an ex-creator too),
    // and read what was shared with them; everything else is for creators.
    if (!access.creator && !OPEN_TO_ANYONE.has(event.routeKey)) return fail(403, 'not_creator');
    return route(event, sub, access);
  };
}

/** Routes a signed-in account outside the creators and owners groups may call. */
const OPEN_TO_ANYONE = new Set(['DELETE /v1/me', 'GET /v1/drafts', 'GET /v1/drafts/{id}', 'POST /v1/creator-requests', 'GET /v1/creator-requests/mine']);

let live: ReturnType<typeof makeHandler> | undefined;

/** Lambda entry point: real DynamoDB and S3, created once per container. */
export const handler = (event: Event): Promise<Result> => {
  if (!live) {
    const s3 = new S3Client({});
    const events = new EventBridgeClient({});
    const drafts = process.env.DRAFTS_BUCKET!;
    const to = process.env.PROMOTE_TO as 'dev' | 'prod' | undefined;
    live = makeHandler({
      repo: studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!),
      store: s3StudioStore(s3, drafts, process.env.ASSETS_BUCKET!),
      emailOf: cognitoEmailOf(new CognitoIdentityProviderClient({})),
      announceOwner: busAnnouncer(events, process.env.BUS_NAME!),
      ...(to && process.env.PROMOTE_BUS
        ? {
            promote: {
              from: process.env.STAGE as 'dev' | 'prod',
              to,
              assetsUrl: process.env.ASSETS_URL!,
              packUrl: (draft: PackRef) => getSignedUrl(s3, new GetObjectCommand({ Bucket: drafts, Key: draftKey(draft) }), { expiresIn: 3600 }),
              send: async (detail: Events['CampaignPromoted']) => {
                const out = await events.send(new PutEventsCommand({ Entries: [{ EventBusName: process.env.PROMOTE_BUS, Source: sources.studio, DetailType: 'CampaignPromoted', Detail: JSON.stringify(detail) }] }));
                if (out.FailedEntryCount) throw new Error(`CampaignPromoted not sent: ${out.Entries?.[0]?.ErrorCode ?? 'unknown'}`);
              },
            },
          }
        : {}),
    });
  }
  return live(event);
};
