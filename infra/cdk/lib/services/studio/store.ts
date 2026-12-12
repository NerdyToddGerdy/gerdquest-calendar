import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';

// The studio's two buckets (ADR 0007):
// - drafts (private): drafts/<id>.json, the whole pack as the creator last saved it.
// - assets (served by CloudFront, read-only to the world): img/<sha256>.webp,
//   immutable, so the CDN can cache them for a year.

export interface StudioStore {
  getPack(id: string): Promise<Record<string, unknown> | null>;
  putPack(id: string, pack: Record<string, unknown>): Promise<void>;
  deletePack(id: string): Promise<void>;
  putImage(key: string, bytes: Uint8Array): Promise<void>;
}

export const draftKey = (id: string) => `drafts/${id}.json`;

export function s3StudioStore(s3: S3Client, draftsBucket: string, assetsBucket: string): StudioStore {
  return {
    async getPack(id) {
      try {
        const out = await s3.send(new GetObjectCommand({ Bucket: draftsBucket, Key: draftKey(id) }));
        return JSON.parse(await out.Body!.transformToString('utf8')) as Record<string, unknown>;
      } catch (e) {
        if ((e as { name?: string }).name === 'NoSuchKey') return null;
        throw e;
      }
    },
    async putPack(id, pack) {
      await s3.send(new PutObjectCommand({ Bucket: draftsBucket, Key: draftKey(id), Body: JSON.stringify(pack), ContentType: 'application/json' }));
    },
    async deletePack(id) {
      await s3.send(new DeleteObjectCommand({ Bucket: draftsBucket, Key: draftKey(id) }));
    },
    async putImage(key, bytes) {
      await s3.send(new PutObjectCommand({ Bucket: assetsBucket, Key: key, Body: bytes, ContentType: 'image/webp', CacheControl: 'public, max-age=31536000, immutable' }));
    },
  };
}
