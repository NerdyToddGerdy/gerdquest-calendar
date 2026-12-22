import { packProblems } from './checks.js';
import { BUILT_IN_OWNER, type StudioRepository } from './repository.js';
import { dropQuietly, type StudioStore } from './store.js';

// Seeding the studio with the game's built-in campaigns (ADR 0011, phase 1).
// Each becomes a draft owned by no account (BUILT_IN_OWNER), which every owner
// may edit, and its current version is kept as the "live" copy that edits are
// checked against. Running it again is safe:
//
// - a draft nobody has edited since it was seeded (revision 0) is refreshed
//   from the repo;
// - an edited draft is left alone, and the report says whether the repo's
//   version changed under it (to reconcile by hand while both are sources).
//
// The live copy always follows the repo: until phase 2 publishes from the
// studio, the repo is what players have.

type Pack = { id: string; title: string };

export interface SeedLine {
  id: string;
  outcome: 'added' | 'refreshed' | 'unchanged' | 'kept edits' | 'kept edits; the repo changed too';
}

export async function seedBuiltIns(
  packs: Pack[],
  deps: { repo: StudioRepository; store: StudioStore; now: () => Date; newId: () => string },
): Promise<SeedLine[]> {
  const { repo, store } = deps;
  const drafts = await repo.list();
  const out: SeedLine[] = [];
  for (const c of packs) {
    const pack = JSON.parse(JSON.stringify(c)) as Record<string, unknown>;
    const json = JSON.stringify(pack);
    const before = await store.getLive(c.id);
    const repoChanged = !before || JSON.stringify(before) !== json;
    const row = drafts.find((d) => d.builtIn === c.id);
    await store.putLive(c.id, pack);
    if (!row) {
      const problems = await packProblems(pack, () => Promise.resolve(false));
      const id = deps.newId();
      const packKey = await store.putPack(id, pack);
      await repo.create({ id, packKey, owner: BUILT_IN_OWNER, title: c.title, status: 'draft', revision: 0, problems: problems.length, updated: deps.now().toISOString(), builtIn: c.id });
      out.push({ id: c.id, outcome: 'added' });
    } else if (row.revision === 0) {
      const packKey = await store.putPack(row.id, pack);
      const pointed = await repo.setPack(row.id, 0, packKey);
      await dropQuietly(store, pointed ? row : { id: row.id, packKey });
      // Someone saved it just now: their edits stay.
      out.push({ id: c.id, outcome: !pointed ? (repoChanged ? 'kept edits; the repo changed too' : 'kept edits') : repoChanged ? 'refreshed' : 'unchanged' });
    } else {
      out.push({ id: c.id, outcome: repoChanged ? 'kept edits; the repo changed too' : 'kept edits' });
    }
  }
  return out;
}
