import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { BUNDLED_CATALOG } from '@questender/engine/content/catalog';
import { checkPack, layoutOf, layoutProblems } from '@questender/engine/content/packTools';
import { packVersion } from '@questender/engine/packVersion';
import type { Campaign } from '@questender/engine/types';
import { packKey, type PackStore } from './packStore.js';
import type { CatalogCover, CommerceRepository } from './repository.js';

// Publishing a campaign pack (#3, ADR 0012): check it exactly as the game
// would, refuse an update that would move or drop a page players have saved
// runs on, then write packs/<id>/<version>.json and point the catalog at it.
// Shared by the admin routes (the creator page) and `npm run pack:upload` /
// `studio:publish` (the owner's own AWS sign-in).

export interface PackWriter {
  put(campaignId: string, version: string, pack: Campaign): Promise<void>;
}

export function s3PackWriter(s3: S3Client, bucket: string): PackWriter {
  return {
    async put(campaignId, version, pack) {
      await s3.send(new PutObjectCommand({ Bucket: bucket, Key: packKey(campaignId, version), Body: JSON.stringify(pack), ContentType: 'application/json' }));
    },
  };
}

export type PublishResult =
  | { ok: true; campaign: Campaign; version: string; previous: string | null; archived: boolean }
  | { ok: false; problems: string[] };

/** Check a whole pack as the app would: a monthly manifest, or a pack that doesn't check out, comes back as problems. */
export async function checkWhole(data: unknown): Promise<{ ok: true; campaign: Campaign } | { ok: false; problems: string[] }> {
  if ((data as { format?: unknown } | null)?.format) return { ok: false, problems: ['Send the whole pack (one JSON file), not a monthly manifest: the server releases pages itself.'] };
  try {
    const { campaign } = await checkPack(data, () => Promise.reject(new Error('a whole pack has no month files')));
    return { ok: true, campaign };
  } catch (e) {
    return { ok: false, problems: String((e as Error).message).split('\n').filter(Boolean) };
  }
}

/**
 * A campaign's Bookshop cover, taken out of its theme: the studio's uploaded
 * cover, or else the first page's picture (none: the Bookshop draws its scene).
 * The campaign comes back without it, as players get it.
 */
export function liftCover(c: Campaign): { campaign: Campaign; cover: CatalogCover | null } {
  const own = c.theme?.cover;
  const first = c.pages.find((p) => p.image)?.image;
  const cover = own ?? (first ? { key: first.key, alt: first.alt } : null);
  if (!own || !c.theme) return { campaign: c, cover };
  const { cover: _cover, ...theme } = c.theme;
  return { campaign: { ...c, theme }, cover };
}

/** Is this the id of a campaign that ships with the game? Those keep shipping with it until ADR 0011's phase 2. */
export const isBundledId = (id: string) => BUNDLED_CATALOG.some((e) => e.id === id);

/** `bundled: false` refuses a campaign id the game ships with (the creator page); the owner's scripts may still use one. */
export async function publishCampaign(deps: { repo: CommerceRepository; packs: PackStore; writer: PackWriter; now?: () => number }, data: unknown, free: boolean, o: { bundled?: boolean } = {}): Promise<PublishResult> {
  const checked = await checkWhole(data);
  if (!checked.ok) return checked;
  // The cover goes to the catalog listing, never into the pack players get (CampaignTheme.cover).
  const { campaign: c, cover } = liftCover(checked.campaign);
  if (o.bundled === false && isBundledId(c.id)) return { ok: false, problems: [`${c.id} is a campaign that ships with the game; give this campaign its own id`] };
  const version = packVersion(c);
  const current = await deps.repo.getCatalog(c.id);
  if (current && current.version !== version) {
    const problems = layoutProblems(layoutOf(await deps.packs.get(c.id, current.version)), layoutOf(c));
    if (problems.length) return { ok: false, problems: [`This update would break saved runs of version ${current.version}:`, ...problems] };
  }
  await deps.writer.put(c.id, version, c);
  const { pages: _p, content: _c, calendar: _k, legacy: _l, ...entry } = c;
  // Publishing a new version doesn't bring an archived campaign back: restoring does.
  await deps.repo.putCatalog({ campaignId: c.id, version, free, entry, ...(cover ? { cover } : {}), updated: (deps.now ?? Date.now)(), ...(current?.archived ? { archived: current.archived } : {}) });
  return { ok: true, campaign: c, version, previous: current?.version ?? null, archived: !!current?.archived };
}

/** Archive a published campaign, or offer it again. Nothing is deleted. Null when it isn't published. */
export async function setArchived(repo: CommerceRepository, campaignId: string, archived: boolean, now: () => number = Date.now): Promise<{ archived: boolean } | null> {
  const row = await repo.getCatalog(campaignId);
  if (!row) return null;
  const { archived: _was, ...offered } = row;
  await repo.putCatalog(archived ? { ...row, archived: row.archived ?? now() } : offered);
  return { archived };
}

/**
 * Campaigns published before covers existed: give each catalog row without a
 * cover its first page's picture, read from its stored pack. The rows it would
 * change, and with `apply`, changes them. Nothing else on the row moves.
 */
export async function backfillCovers(deps: { repo: CommerceRepository; packs: PackStore }, apply: boolean): Promise<{ campaignId: string; cover: CatalogCover }[]> {
  const out: { campaignId: string; cover: CatalogCover }[] = [];
  for (const row of await deps.repo.listCatalog()) {
    if (row.cover) continue;
    const { cover } = liftCover(await deps.packs.get(row.campaignId, row.version));
    if (!cover) continue;
    out.push({ campaignId: row.campaignId, cover });
    if (apply) await deps.repo.putCatalog({ ...row, cover });
  }
  return out;
}
