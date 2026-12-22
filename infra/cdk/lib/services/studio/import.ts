import { createHash } from 'node:crypto';
import { MAX_IMAGE_BYTES, imageKey } from '@gerdquest/api-types/studio';
import { isWebp, packImages, packProblems } from './checks.js';
import type { DraftRow, StudioRepository } from './repository.js';
import { dropQuietly, type StudioStore } from './store.js';

// Owner's tool (ADR 0011, decision 4): a campaign written outside the creator
// page, as a pack JSON file, becomes a draft of the owner's in the studio. From
// there it is edited, play-tested, reviewed and published like any other, so the
// creator, not the repo, is where it lives.

export type ImportOutcome = 'added' | 'replaced' | 'refused';

export interface ImportLine {
  campaignId: string;
  outcome: ImportOutcome;
  /** Pictures sent to the assets host (already there: skipped). */
  uploaded?: number;
  /** The studio draft's id (none when refused). */
  draftId?: string;
  problems: string[];
  /** Why it was refused. */
  reason?: string;
}

export interface ImportDeps {
  repo: StudioRepository;
  store: StudioStore;
  /** The account the draft belongs to, and its email (shown to admins). */
  owner: { sub: string; email: string };
  /** Campaign ids the game ships with: those come into the studio by studio:seed, never as new drafts. */
  shipped: ReadonlySet<string>;
  now: () => Date;
  newId: () => string;
  /** Replace the owner's existing draft of the same campaign (only while it is a draft: never one in review or approved). */
  replace?: boolean;
  /** The WebP bytes of a picture the pack names, by its hash (from the files beside the pack); null when there's no such file. */
  readImage?: (hash: string) => Uint8Array | null;
}

/**
 * What's wrong with a picture's bytes, checked as the studio's upload route
 * checks them (a WebP, at most MAX_IMAGE_BYTES, named by its SHA-256); null if fine.
 */
export function imageProblem(hash: string, bytes: Uint8Array): string | null {
  if (bytes.length > MAX_IMAGE_BYTES) return `${imageKey(hash)}: ${bytes.length} bytes, over the ${MAX_IMAGE_BYTES}-byte limit`;
  if (!isWebp(bytes)) return `${imageKey(hash)}: not a WebP image`;
  if (createHash('sha256').update(bytes).digest('hex') !== hash) return `${imageKey(hash)}: the file's bytes don't match its hash`;
  return null;
}

/**
 * Sends every picture the pack names that isn't on the assets host yet, from
 * `readImage`, recording it as the owner's upload (as the creator page does).
 * Refuses, uploading nothing, if any is missing or fails the upload checks.
 */
export async function uploadPackImages(
  pack: unknown,
  deps: Pick<ImportDeps, 'repo' | 'store' | 'owner' | 'now'> & { readImage: (hash: string) => Uint8Array | null },
): Promise<{ uploaded: number } | { problems: string[] }> {
  const hashes = [...new Set(packImages(pack).map((i) => i.hash))];
  const missing = [];
  for (const h of hashes) if (!(await deps.repo.hasImage(h))) missing.push(h);
  const files = missing.map((h) => [h, deps.readImage(h)] as const);
  const problems = files.map(([h, b]) => (b ? imageProblem(h, b) : `${imageKey(h)}: no file ${h}.webp beside the pack, and it isn't uploaded`)).filter((x): x is string => !!x);
  if (problems.length) return { problems };
  for (const [h, b] of files) {
    await deps.store.putImage(imageKey(h), b!);
    await deps.repo.addImage(h, deps.owner.sub, deps.now().toISOString());
  }
  return { uploaded: files.length };
}

/** Stores `pack` as the owner's draft. A draft with problems is still stored (saving never fails on problems, ADR 0007). */
export async function importDraft(pack: Record<string, unknown>, deps: ImportDeps): Promise<ImportLine> {
  const { repo, store, owner } = deps;
  const campaignId = typeof pack.id === 'string' ? pack.id : '';
  const title = typeof pack.title === 'string' && pack.title ? pack.title : campaignId;
  const refuse = (reason: string): ImportLine => ({ campaignId, outcome: 'refused', problems: [], reason });
  if (!campaignId) return refuse('the pack has no id');
  if (deps.shipped.has(campaignId)) return refuse(`${campaignId} ships with the game: use studio:seed for it`);
  let uploaded: number | undefined;
  if (deps.readImage) {
    const sent = await uploadPackImages(pack, { ...deps, readImage: deps.readImage });
    if ('problems' in sent) return { ...refuse(`its pictures can't be uploaded`), problems: sent.problems };
    uploaded = sent.uploaded;
  }
  const problems = await packProblems(pack, (h) => repo.hasImage(h));
  const updated = deps.now().toISOString();
  const mine = (await repo.list()).filter((d) => d.owner === owner.sub && d.campaignId === campaignId);
  if (mine.length) {
    if (!deps.replace) return refuse(`${owner.email} already has a draft of ${campaignId} (${mine[0]!.id}): pass --replace to overwrite it`);
    if (mine.length > 1) return refuse(`${owner.email} has ${mine.length} drafts of ${campaignId}: delete the extras in the creator first`);
    const row = mine[0]!;
    if (row.status !== 'draft') return refuse(`the draft of ${campaignId} is ${row.status}: only a draft is replaced`);
    const packKey = await store.putPack(row.id, pack);
    const saved = await repo.save(row.id, row.revision, { title, problems: problems.length, updated, campaignId, status: 'draft', packKey });
    await dropQuietly(store, saved ? row : { id: row.id, packKey });
    if (!saved) return refuse(`the draft of ${campaignId} changed while importing: try again`);
    return { campaignId, outcome: 'replaced', draftId: row.id, problems, uploaded };
  }
  const id = deps.newId();
  const packKey = await store.putPack(id, pack);
  const row: DraftRow = { id, packKey, owner: owner.sub, ownerEmail: owner.email, title, status: 'draft', revision: 0, problems: problems.length, updated, campaignId };
  await repo.create(row);
  return { campaignId, outcome: 'added', draftId: id, problems, uploaded };
}
