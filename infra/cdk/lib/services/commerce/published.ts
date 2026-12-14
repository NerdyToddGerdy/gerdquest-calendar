// The Published table (the admin tool's Creators tab and the creator page,
// ADR 0012): what the commerce
// catalog holds on a stage. Pure, so it can be tested without AWS.
import type { CatalogRow } from './repository.js';

export interface Published {
  campaignId: string;
  title: string;
  version: string;
  free: boolean;
  /** ISO time it was last published. */
  updated: string;
  /** ISO time it was archived, or null if it's offered. */
  archived: string | null;
}

/** Offered campaigns first, then archived ones; each by title. */
export function publishedList(rows: CatalogRow[]): Published[] {
  return rows
    .map((r) => ({
      campaignId: r.campaignId,
      title: typeof r.entry.title === 'string' ? r.entry.title : r.campaignId,
      version: r.version,
      free: r.free,
      updated: new Date(r.updated).toISOString(),
      archived: r.archived ? new Date(r.archived).toISOString() : null,
    }))
    .sort((a, b) => Number(!!a.archived) - Number(!!b.archived) || a.title.localeCompare(b.title));
}
