import '@questender/engine/content/catalog';
import { KNOWN_IDS } from '@questender/engine/content';
import { PackError, parsePack } from '@questender/engine/packSchema';
import { layoutOf, layoutProblems } from '@questender/engine/content/packTools';
import { imageKey } from '@gerdquest/api-types/studio';

// What the engine thinks of a draft: the same checks the app runs on a pack it
// loads (importing the catalog registers the shared base content, so ids are
// checked against what the app knows), plus one the app can't make: every
// picture (page, hero, foe or friend) was uploaded here.

/** Every problem with a draft's pack, as "path: message" lines (none: ready to submit). */
export async function packProblems(pack: unknown, hasImage: (hash: string) => Promise<boolean>): Promise<string[]> {
  const out: string[] = [];
  try {
    parsePack(pack, KNOWN_IDS);
  } catch (e) {
    if (e instanceof PackError) out.push(...e.problems);
    else out.push(`(pack): ${(e as Error).message}`);
  }
  // Every picture the pack names (pages, heroes, foes, friends) must be one uploaded here.
  for (const { path, hash } of packImages(pack)) if (!(await hasImage(hash))) out.push(`${path}.image: ${imageKey(hash)} hasn't been uploaded`);
  return out;
}

/** Every uploaded picture a pack names (pages, heroes, foes, friends): where, and its hash. */
export function packImages(pack: unknown): { path: string; hash: string }[] {
  const p = (pack ?? {}) as { pages?: unknown; content?: { heroes?: unknown; enemies?: unknown; friends?: unknown } | null; theme?: { cover?: unknown } | null };
  // The Bookshop cover is a picture like any other: checked, and copied when sent on.
  const lists: [string, unknown][] = [['pages', p.pages], ['content.heroes', p.content?.heroes], ['content.enemies', p.content?.enemies], ['content.friends', p.content?.friends], ['theme', p.theme?.cover ? [{ image: p.theme.cover }] : []]];
  const out: { path: string; hash: string }[] = [];
  const add = (path: string, image: unknown) => {
    const key = (image as { key?: unknown } | null | undefined)?.key;
    const hash = typeof key === 'string' ? /^img\/([0-9a-f]{64})\.webp$/.exec(key)?.[1] : undefined;
    if (hash) out.push({ path, hash });
  };
  for (const [path, entries] of lists) {
    if (!Array.isArray(entries)) continue;
    for (const [i, x] of entries.entries()) {
      const { image, imageIf } = (x ?? {}) as { image?: unknown; imageIf?: unknown };
      add(`${path}.${i}`, image);
      // A page's other pictures (pack format 9).
      if (Array.isArray(imageIf)) for (const [j, other] of imageIf.entries()) add(`${path}.${i}.imageIf.${j}`, other);
    }
  }
  return out;
}

/** Is this the start of a WebP file (RIFF....WEBP)? */
export const isWebp = (b: Uint8Array) =>
  b.length >= 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP';

type Pack = { id?: unknown; pages?: { id?: unknown }[]; content?: Record<string, { id?: unknown }[] | undefined> | null; achievements?: { id?: unknown }[] };

const ids = (xs: { id?: unknown }[] | undefined) => new Set((Array.isArray(xs) ? xs : []).map((x) => x?.id).filter((x): x is string => typeof x === 'string'));

/**
 * What an edit to a built-in campaign would break for players (ADR 0011): the
 * campaign's id, first date or rules changing, a page moved off its date or
 * removed, or an id that saves can refer to (a page, hero, ability, item, foe,
 * craft or achievement) renamed or deleted. Adding pages at the end, and
 * changing words, numbers and pictures, is fine.
 */
export function builtInProblems(live: unknown, next: unknown): string[] {
  let out: string[];
  try {
    out = layoutProblems(layoutOf(live), layoutOf(next)).map((p) => `(saved runs): ${p}`);
  } catch (e) {
    return [`(saved runs): ${(e as Error).message}`];
  }
  const a = live as Pack;
  const b = next as Pack;
  const kinds: [string, { id?: unknown }[] | undefined, { id?: unknown }[] | undefined][] = [
    ['pages', a.pages, b.pages],
    ['achievements', a.achievements, b.achievements],
    ...['heroes', 'abilities', 'items', 'enemies', 'craft'].map((k): [string, { id?: unknown }[] | undefined, { id?: unknown }[] | undefined] => [`content.${k}`, a.content?.[k], b.content?.[k]]),
  ];
  for (const [path, was, now] of kinds) {
    const kept = ids(now);
    const gone = [...ids(was)].filter((id) => !kept.has(id));
    if (gone.length) out.push(`${path}: ${gone.slice(0, 5).map((g) => `"${g}"`).join(', ')}${gone.length > 5 ? ` and ${gone.length - 5} more` : ''} ${gone.length === 1 ? 'is' : 'are'} gone; saved runs refer to ${gone.length === 1 ? 'it' : 'them'}, so keep the id (change anything else)`);
  }
  return out;
}
