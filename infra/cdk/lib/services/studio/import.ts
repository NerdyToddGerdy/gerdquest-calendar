import { packProblems } from './checks.js';
import type { DraftRow, StudioRepository } from './repository.js';
import type { StudioStore } from './store.js';

// Owner's tool (ADR 0011, decision 4): a campaign written outside the creator
// page, as a pack JSON file, becomes a draft of the owner's in the studio. From
// there it is edited, play-tested, reviewed and published like any other, so the
// creator, not the repo, is where it lives.

export type ImportOutcome = 'added' | 'replaced' | 'refused';

export interface ImportLine {
  campaignId: string;
  outcome: ImportOutcome;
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
}

/** Stores `pack` as the owner's draft. A draft with problems is still stored (saving never fails on problems, ADR 0007). */
export async function importDraft(pack: Record<string, unknown>, deps: ImportDeps): Promise<ImportLine> {
  const { repo, store, owner } = deps;
  const campaignId = typeof pack.id === 'string' ? pack.id : '';
  const title = typeof pack.title === 'string' && pack.title ? pack.title : campaignId;
  const refuse = (reason: string): ImportLine => ({ campaignId, outcome: 'refused', problems: [], reason });
  if (!campaignId) return refuse('the pack has no id');
  if (deps.shipped.has(campaignId)) return refuse(`${campaignId} ships with the game: use studio:seed for it`);
  const problems = await packProblems(pack, (h) => repo.hasImage(h));
  const updated = deps.now().toISOString();
  const mine = (await repo.list()).filter((d) => d.owner === owner.sub && d.campaignId === campaignId);
  if (mine.length) {
    if (!deps.replace) return refuse(`${owner.email} already has a draft of ${campaignId} (${mine[0]!.id}): pass --replace to overwrite it`);
    if (mine.length > 1) return refuse(`${owner.email} has ${mine.length} drafts of ${campaignId}: delete the extras in the creator first`);
    const row = mine[0]!;
    if (row.status !== 'draft') return refuse(`the draft of ${campaignId} is ${row.status}: only a draft is replaced`);
    const saved = await repo.save(row.id, row.revision, { title, problems: problems.length, updated, campaignId, status: 'draft' });
    if (!saved) return refuse(`the draft of ${campaignId} changed while importing: try again`);
    await store.putPack(row.id, pack);
    return { campaignId, outcome: 'replaced', draftId: row.id, problems };
  }
  const id = deps.newId();
  await store.putPack(id, pack);
  const row: DraftRow = { id, owner: owner.sub, ownerEmail: owner.email, title, status: 'draft', revision: 0, problems: problems.length, updated, campaignId };
  await repo.create(row);
  return { campaignId, outcome: 'added', draftId: id, problems };
}
