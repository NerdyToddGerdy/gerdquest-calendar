import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import '@questender/engine/content/catalog';
import { KNOWN_IDS } from '@questender/engine/content';
import { parsePack } from '@questender/engine/packSchema';
import type { Campaign } from '@questender/engine/types';

// Whole campaign packs in the private bucket (#3): packs/<id>/<version>.json,
// written by `npm run pack:upload` after `pack:check`. The bucket blocks all
// public access; only this service's function can read it, and the browser
// only ever gets released pages (engine packRelease.ts), never the file.
//
// Importing the engine catalog registers the shared base content, so a pack
// is validated against the same ids the app knows.

export interface PackStore {
  /** The pack at this version, validated. Cached for the life of the function. */
  get(campaignId: string, version: string): Promise<Campaign>;
}

export const packKey = (campaignId: string, version: string) => `packs/${campaignId}/${version}.json`;

export function s3PackStore(s3: S3Client, bucket: string): PackStore {
  const cache = new Map<string, Promise<Campaign>>();
  return {
    get(campaignId, version) {
      const key = packKey(campaignId, version);
      let p = cache.get(key);
      if (!p) {
        p = (async () => {
          const out = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
          const text = await out.Body!.transformToString('utf8');
          return parsePack(JSON.parse(text), KNOWN_IDS, campaignId);
        })();
        // A failed read is retried on the next request instead of being cached.
        p.catch(() => cache.delete(key));
        cache.set(key, p);
      }
      return p;
    },
  };
}
