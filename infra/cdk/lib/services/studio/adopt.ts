import type { PublishedRecord } from '@gerdquest/api-types/studio';
import type { Announce } from './announce.js';
import { BUILT_IN_OWNER, type DraftRow, type StudioRepository } from './repository.js';

// The game's built-in campaigns (ADR 0011), owned by an account (the owner's
// choice, 2026-12-21): seeded drafts belong to no account ("The game") until
// this gives them to one, so the studio lists them as that account's and its
// Monitoring shows their numbers. A built-in that is in the stage's catalog,
// published as a pack like every other campaign, is recorded as published
// (taken down, if the catalog archived it). One still bundled with the game
// keeps its status. They stay built-ins: the page-order guard still checks
// them, and nobody can delete them.

/** A campaign in the stage's catalog. */
export interface CatalogEntry {
  archived: boolean;
  free: boolean;
  /** When it was last published. */
  updated: string;
}

export interface AdoptLine {
  campaignId: string;
  title: string;
  from: DraftRow['status'];
  to: DraftRow['status'];
  /** Was it "The game"'s until now. */
  adopted: boolean;
  /** Is it in the catalog (published as a pack). */
  inCatalog: boolean;
}

/**
 * Gives every built-in draft to `owner` and records the published ones.
 * With `apply` false it only reports. Safe to run again.
 */
export async function adoptBuiltIns(deps: {
  repo: StudioRepository;
  owner: { sub: string; email: string };
  catalog: ReadonlyMap<string, CatalogEntry>;
  announceOwner: Announce;
  apply: boolean;
}): Promise<AdoptLine[]> {
  const { repo, owner, catalog, apply } = deps;
  const out: AdoptLine[] = [];
  for (const d of await repo.list()) {
    if (!d.builtIn) continue;
    const adopted = d.owner === BUILT_IN_OWNER;
    // Someone else's already: not ours to take.
    if (!adopted && d.owner !== owner.sub) continue;
    const live = catalog.get(d.builtIn);
    // A draft nobody has edited is the live campaign; an edited one is newer work, so it stays a draft (with the live version recorded).
    const unedited = d.status === 'draft' && d.revision === 0;
    const to: DraftRow['status'] = live && (unedited || d.status === 'published' || d.status === 'taken_down') ? (live.archived ? 'taken_down' : 'published') : d.status;
    out.push({ campaignId: d.builtIn, title: d.title, from: d.status, to, adopted, inCatalog: !!live });
    if (!apply) continue;
    if (adopted || d.ownerEmail !== owner.email) await repo.setOwner(d.id, owner.sub, owner.email);
    if (live) {
      const published: PublishedRecord = d.published ?? { campaignId: d.builtIn, at: live.updated, free: live.free };
      await repo.setStatus(d.id, [d.status], to, d.updated, undefined, undefined, published);
    }
    // Its numbers are its owner's now (a bundled built-in is played and counted too).
    await deps.announceOwner({ campaignId: d.builtIn, owner: owner.sub });
  }
  return out;
}
