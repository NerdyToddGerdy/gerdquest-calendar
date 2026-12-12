// Uploaded page images (pack format 3): a pack names a picture only by its
// content hash on the app's own assets host, never by an outside URL. Kept out
// of packSchema.ts so the app can check a key without loading zod.

/** An uploaded page image: its SHA-256 content hash, as WebP (see Day.image). */
export const IMAGE_KEY = /^img\/[0-9a-f]{64}\.webp$/
