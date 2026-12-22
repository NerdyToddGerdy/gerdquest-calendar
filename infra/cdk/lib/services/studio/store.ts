import { randomBytes } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';

// The studio's two buckets (ADR 0007):
// - drafts (private): drafts/<id>/<packKey>.json, the whole pack as the creator last saved it.
//   Every write goes to a new name, and the draft's row names the one that counts
//   (`packKey`), so a save that loses a race never touches the pack that won.
//   Drafts not saved since 0.76.9 have no packKey: theirs is drafts/<id>.json;
//   builtin/<campaignId>.json, a built-in campaign as players have it now (ADR 0011),
//   which its draft's edits are checked against so saved runs keep working.
// - assets (served by CloudFront, read-only to the world): img/<sha256>.webp,
//   immutable, so the CDN can cache them for a year.

/** A draft's row, as far as finding its pack goes. */
export interface PackRef {
  id: string;
  packKey?: string;
}

export interface StudioStore {
  /** The pack a draft's row names. */
  getPack(draft: PackRef): Promise<Record<string, unknown> | null>;
  /** Stores a pack under a new name and returns it (`packKey`). Nothing reads it until the draft's row names it. */
  putPack(id: string, pack: Record<string, unknown>): Promise<string>;
  /** Deletes one stored pack, once no row names it. */
  dropPack(draft: PackRef): Promise<void>;
  /** Deletes everything stored for a draft. */
  deletePack(id: string): Promise<void>;
  /** A built-in campaign as players have it now (null if never seeded). */
  getLive(campaignId: string): Promise<Record<string, unknown> | null>;
  putLive(campaignId: string, pack: Record<string, unknown>): Promise<void>;
  putImage(key: string, bytes: Uint8Array): Promise<void>;
}

export const draftKey = ({ id, packKey }: PackRef) => (packKey ? `drafts/${id}/${packKey}.json` : `drafts/${id}.json`);
export const liveKey = (campaignId: string) => `builtin/${campaignId}.json`;

export function s3StudioStore(s3: S3Client, draftsBucket: string, assetsBucket: string): StudioStore {
  const read = async (key: string) => {
    try {
      const out = await s3.send(new GetObjectCommand({ Bucket: draftsBucket, Key: key }));
      return JSON.parse(await out.Body!.transformToString('utf8')) as Record<string, unknown>;
    } catch (e) {
      if ((e as { name?: string }).name === 'NoSuchKey') return null;
      throw e;
    }
  };
  const write = (key: string, pack: Record<string, unknown>) =>
    s3.send(new PutObjectCommand({ Bucket: draftsBucket, Key: key, Body: JSON.stringify(pack), ContentType: 'application/json' }));
  return {
    getPack: (draft) => read(draftKey(draft)),
    async putPack(id, pack) {
      const packKey = randomBytes(9).toString('base64url');
      await write(draftKey({ id, packKey }), pack);
      return packKey;
    },
    async dropPack(draft) {
      await s3.send(new DeleteObjectCommand({ Bucket: draftsBucket, Key: draftKey(draft) }));
    },
    getLive: (campaignId) => read(liveKey(campaignId)),
    async putLive(campaignId, pack) {
      await write(liveKey(campaignId), pack);
    },
    async deletePack(id) {
      let token: string | undefined;
      do {
        const page = await s3.send(new ListObjectsV2Command({ Bucket: draftsBucket, Prefix: `drafts/${id}/`, ContinuationToken: token }));
        for (const o of page.Contents ?? []) await s3.send(new DeleteObjectCommand({ Bucket: draftsBucket, Key: o.Key! }));
        token = page.NextContinuationToken;
      } while (token);
      await s3.send(new DeleteObjectCommand({ Bucket: draftsBucket, Key: draftKey({ id }) }));
    },
    async putImage(key, bytes) {
      await s3.send(new PutObjectCommand({ Bucket: assetsBucket, Key: key, Body: bytes, ContentType: 'image/webp', CacheControl: 'public, max-age=31536000, immutable' }));
    },
  };
}

/** Tidies up a pack no row names any more. Never fails what it follows: a leftover goes when its draft is deleted. */
export async function dropQuietly(store: StudioStore, draft: PackRef): Promise<void> {
  try {
    await store.dropPack(draft);
  } catch (e) {
    console.warn(JSON.stringify({ msg: 'old draft pack not deleted', id: draft.id, error: (e as Error).name }));
  }
}
