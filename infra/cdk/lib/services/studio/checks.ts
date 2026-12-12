import '@questender/engine/content/catalog';
import { KNOWN_IDS } from '@questender/engine/content';
import { PackError, parsePack } from '@questender/engine/packSchema';
import { imageKey } from '@gerdquest/api-types/studio';

// What the engine thinks of a draft: the same checks the app runs on a pack it
// loads (importing the catalog registers the shared base content, so ids are
// checked against what the app knows), plus one the app can't make: every
// picture (page, hero or foe) was uploaded here.

/** Every problem with a draft's pack, as "path: message" lines (none: ready to submit). */
export async function packProblems(pack: unknown, hasImage: (hash: string) => Promise<boolean>): Promise<string[]> {
  const out: string[] = [];
  try {
    parsePack(pack, KNOWN_IDS);
  } catch (e) {
    if (e instanceof PackError) out.push(...e.problems);
    else out.push(`(pack): ${(e as Error).message}`);
  }
  // Every picture the pack names (pages, heroes, foes) must be one uploaded here.
  const p = (pack ?? {}) as { pages?: unknown; content?: { heroes?: unknown; enemies?: unknown } | null };
  const lists: [string, unknown][] = [['pages', p.pages], ['content.heroes', p.content?.heroes], ['content.enemies', p.content?.enemies]];
  for (const [path, entries] of lists) {
    if (!Array.isArray(entries)) continue;
    for (const [i, x] of entries.entries()) {
      const key = (x as { image?: { key?: unknown } } | null)?.image?.key;
      if (typeof key !== 'string') continue;
      const hash = /^img\/([0-9a-f]{64})\.webp$/.exec(key)?.[1];
      if (hash && !(await hasImage(hash))) out.push(`${path}.${i}.image: ${imageKey(hash)} hasn't been uploaded`);
    }
  }
  return out;
}

/** Is this the start of a WebP file (RIFF....WEBP)? */
export const isWebp = (b: Uint8Array) =>
  b.length >= 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP';
