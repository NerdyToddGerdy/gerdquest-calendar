import { imageKey, type StageCopy } from '@gerdquest/api-types/studio';
import type { Events } from '../../shared/contracts.js';
import { packImages, packProblems } from './checks.js';
import { uploadPackImages } from './import.js';
import { isPendingOwner, pendingOwner, type DraftRow, type StudioRepository } from './repository.js';
import { dropQuietly, type StudioStore } from './store.js';

// A campaign sent on from the previous stage (CampaignPromoted, dev → prod; the
// owner's choice, 2026-12-21): only one already published there is sent, and it
// arrives here ready to publish, so an admin publishes it on this stage after a
// last look. Its pictures come from the sending stage's image host and are
// checked as uploads are. Sent again, it replaces the copy here (only a copy:
// never a draft written on this stage).

export type Promotion = Events['CampaignPromoted'];

export interface PromoteDeps {
  repo: StudioRepository;
  store: StudioStore;
  /** This stage. */
  stage: 'dev' | 'prod';
  /** The bytes at a URL; null when it isn't there (404). Throws on any other failure, so the event is retried. */
  fetchBytes: (url: string) => Promise<Uint8Array | null>;
  now: () => Date;
  newId: () => string;
}

export type PromoteOutcome = { outcome: 'added' | 'replaced'; draftId: string; problems: number } | { outcome: 'refused'; reason: string };

export async function receivePromotion(p: Promotion, deps: PromoteDeps): Promise<PromoteOutcome> {
  const { repo, store } = deps;
  const refuse = (reason: string): PromoteOutcome => ({ outcome: 'refused', reason });
  if (p.to !== deps.stage) return refuse(`sent to ${p.to}, and this is ${deps.stage}`);

  const raw = await deps.fetchBytes(p.packUrl);
  if (!raw) return refuse('the pack link has expired or the draft is gone');
  let pack: Record<string, unknown>;
  try {
    pack = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
  } catch {
    return refuse('the pack is not JSON');
  }
  if (pack.id !== p.campaignId) return refuse(`the pack is ${String(pack.id)}, not ${p.campaignId}`);

  const rows = await repo.list();
  const copies = rows.filter((d) => !d.builtIn && d.campaignId === p.campaignId);
  if (copies.length > 1) return refuse(`${copies.length} drafts here are ${p.campaignId}: keep one`);
  const row = copies[0];
  if (row && !row.sentFrom) return refuse(`a draft of ${p.campaignId} was written here: it isn't replaced by a copy`);

  // Accounts differ per stage: the creator's account here, by email, if the studio has seen it.
  const email = p.ownerEmail?.trim().toLowerCase() || null;
  const known = email ? (rows.find((d) => d.ownerEmail?.toLowerCase() === email && !isPendingOwner(d.owner))?.owner ?? (await repo.listRequests()).find((r) => r.email.toLowerCase() === email)?.sub) : undefined;
  const owner = row?.owner ?? known ?? pendingOwner(email ?? 'unknown');

  // Its pictures: any this stage doesn't have yet, from the sending stage's host, checked as uploads are.
  const files = new Map<string, Uint8Array>();
  const wanted: string[] = [];
  for (const h of new Set(packImages(pack).map((i) => i.hash))) if (!(await repo.hasImage(h))) wanted.push(h);
  // Eight at a time: a month of pictures arrives well inside the function's time limit.
  for (let i = 0; i < wanted.length; i += 8) {
    await Promise.all(
      wanted.slice(i, i + 8).map(async (h) => {
        const b = await deps.fetchBytes(`${p.assetsUrl.replace(/\/+$/, '')}/${imageKey(h)}`);
        if (b) files.set(h, b);
      }),
    );
  }
  const sent = await uploadPackImages(pack, { repo, store, owner: { sub: owner, email: email ?? '' }, now: deps.now, readImage: (h) => files.get(h) ?? null });
  if ('problems' in sent) return refuse(`its pictures: ${sent.problems.join('; ')}`);

  const problems = await packProblems(pack, (h) => repo.hasImage(h));
  // Clean, it's ready to publish; otherwise it waits here as Needs fixes, saying why.
  const status: DraftRow['status'] = problems.length ? 'needs_fixes' : 'approved';
  const note = problems.length ? `Sent from ${p.from} with ${problems.length} problem${problems.length === 1 ? '' : 's'} to fix here first.` : '';
  const updated = deps.now().toISOString();
  const sentFrom: StageCopy = { stage: p.from, at: p.at, ...(p.by ? { by: p.by } : {}) };
  const title = typeof pack.title === 'string' && pack.title ? pack.title : p.title;

  if (row) {
    const packKey = await store.putPack(row.id, pack);
    const saved = await repo.save(row.id, row.revision, { title, problems: problems.length, updated, campaignId: p.campaignId, status, packKey });
    await dropQuietly(store, saved ? row : { id: row.id, packKey });
    // Someone changed it meanwhile: try again (the event is redelivered).
    if (!saved) throw new Error(`the copy of ${p.campaignId} changed while it was replaced`);
    await repo.setStatus(row.id, [status], status, updated, note, p.rights ?? undefined);
    await repo.setSent(row.id, 'sentFrom', sentFrom);
    return { outcome: 'replaced', draftId: row.id, problems: problems.length };
  }
  const id = deps.newId();
  const packKey = await store.putPack(id, pack);
  await repo.create({
    id,
    packKey,
    owner,
    ...(email ? { ownerEmail: email } : {}),
    title,
    status,
    revision: 0,
    problems: problems.length,
    updated,
    campaignId: p.campaignId,
    ...(note ? { note } : {}),
    ...(p.rights ? { rights: p.rights } : {}),
    sentFrom,
  });
  return { outcome: 'added', draftId: id, problems: problems.length };
}

export type PromotionResultEvent = Events['CampaignPromotionResult'];

/** The result to send back for what receivePromotion did (CampaignPromotionResult). */
export function promotionResult(p: Promotion, out: PromoteOutcome, at: string): PromotionResultEvent {
  const result = out.outcome === 'refused' ? 'refused' : out.problems ? 'needs_fixes' : 'ready';
  const reason = out.outcome === 'refused' ? out.reason : out.problems ? `${out.problems} problem${out.problems === 1 ? '' : 's'} to fix on ${p.to}` : null;
  return { from: p.to, to: p.from, draftId: p.draftId, campaignId: p.campaignId, sentAt: p.at, result, reason, at };
}

/**
 * On the sending stage: record what the other stage did, on the draft's
 * `sentTo`. Only for the latest send (a result for an older one is ignored);
 * false when ignored or the draft is gone.
 */
export async function recordPromotionResult(r: PromotionResultEvent, repo: StudioRepository): Promise<boolean> {
  const d = await repo.get(r.draftId);
  if (!d?.sentTo || d.sentTo.stage !== r.from || d.sentTo.at !== r.sentAt) return false;
  const { result: _r, reason: _why, ...sent } = d.sentTo;
  await repo.setSent(r.draftId, 'sentTo', { ...sent, result: r.result, ...(r.reason ? { reason: r.reason } : {}) });
  return true;
}
