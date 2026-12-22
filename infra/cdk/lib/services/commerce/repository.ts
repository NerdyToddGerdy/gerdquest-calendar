import { DeleteCommand, GetCommand, PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { queryAll } from '../../shared/dynamo.js';

// Commerce table (#3, ADR 0005). One table, owned by this service alone:
//
//   CATALOG       CAMPAIGN#<id>            campaignId, version, free, entry, updated, archived?
//   USER#<sub>    OWNS#<id>                source, grantedAt        (an entitlement)
//   USER#<sub>    RUN#<id>#<startDate>     createdAt                (a registered run)
//
// The player's `sub` comes only from the verified JWT; every user key is built here.

/** A picture on the image host, as a pack names it. */
export interface CatalogCover {
  key: string;
  alt: string;
}

export interface CatalogRow {
  campaignId: string;
  /** Content version (packVersion) of the pack in the bucket, at packs/<id>/<version>.json. */
  version: string;
  /** Everyone may play it (no entitlement needed). */
  free: boolean;
  /** The campaign's catalog entry (engine CampaignEntry), shown in the library. */
  entry: Record<string, unknown>;
  /** Its Bookshop cover (the studio's upload, or its first page's picture); none: the Bookshop draws its scene. */
  cover?: CatalogCover;
  updated: number;
  /**
   * When an admin archived it (ms), if they did (`npm run pack:archive`). An
   * archived campaign is no longer offered: a free one stays only for players
   * with a run of it, a paid one for those who bought it. Nothing is deleted,
   * so `--restore` brings it back as it was.
   */
  archived?: number;
}

export type EntitlementSource = 'stripe' | 'gift' | 'promo' | 'grant';

export interface CommerceRepository {
  getCatalog(campaignId: string): Promise<CatalogRow | null>;
  listCatalog(): Promise<CatalogRow[]>;
  putCatalog(row: CatalogRow): Promise<void>;
  owns(sub: string, campaignId: string): Promise<boolean>;
  grant(sub: string, campaignId: string, source: EntitlementSource): Promise<void>;
  hasRun(sub: string, campaignId: string, startDate: string): Promise<boolean>;
  /** Registers a run; false if it was already there. */
  addRun(sub: string, campaignId: string, startDate: string): Promise<boolean>;
  countRuns(sub: string, campaignId: string): Promise<number>;
  /** Removes every item keyed by this player (runs and entitlements). */
  deleteUser(sub: string): Promise<void>;
  /**
   * Two accounts became one (AccountsMerged): `to` gets every entitlement and
   * registered run of `from` it lacks (a union; MAX_RUNS_PER_CAMPAIGN does not
   * apply), then `from`'s items are deleted. Safe to run again.
   */
  mergeUser(from: string, to: string): Promise<{ moved: number }>;
}

const user = (sub: string) => `USER#${sub}`;

export function commerceRepository(db: DynamoDBDocumentClient, table: string): CommerceRepository {
  /** Every item under `pk` whose sk starts with `prefix` (all of them when it's empty). */
  const query = (pk: string, prefix: string, select?: 'COUNT') => queryAll(db, table, pk, { prefix, select });
  const exists = async (pk: string, sk: string) => !!(await db.send(new GetCommand({ TableName: table, Key: { pk, sk }, ProjectionExpression: 'pk' }))).Item;
  const strip = (item: Record<string, unknown>): CatalogRow => {
    const { pk: _pk, sk: _sk, ...row } = item;
    return row as unknown as CatalogRow;
  };

  return {
    async getCatalog(campaignId) {
      const item = (await db.send(new GetCommand({ TableName: table, Key: { pk: 'CATALOG', sk: `CAMPAIGN#${campaignId}` } }))).Item;
      return item ? strip(item) : null;
    },
    async listCatalog() {
      return (await query('CATALOG', 'CAMPAIGN#')).items.map(strip);
    },
    async putCatalog(row) {
      await db.send(new PutCommand({ TableName: table, Item: { pk: 'CATALOG', sk: `CAMPAIGN#${row.campaignId}`, ...row } }));
    },
    owns: (sub, campaignId) => exists(user(sub), `OWNS#${campaignId}`),
    async grant(sub, campaignId, source) {
      await db.send(new PutCommand({ TableName: table, Item: { pk: user(sub), sk: `OWNS#${campaignId}`, source, grantedAt: Date.now() } }));
    },
    hasRun: (sub, campaignId, startDate) => exists(user(sub), `RUN#${campaignId}#${startDate}`),
    async addRun(sub, campaignId, startDate) {
      try {
        await db.send(
          new PutCommand({
            TableName: table,
            Item: { pk: user(sub), sk: `RUN#${campaignId}#${startDate}`, createdAt: Date.now() },
            ConditionExpression: 'attribute_not_exists(pk)',
          }),
        );
        return true;
      } catch (e) {
        if ((e as { name?: string }).name === 'ConditionalCheckFailedException') return false;
        throw e;
      }
    },
    async countRuns(sub, campaignId) {
      return (await query(user(sub), `RUN#${campaignId}#`, 'COUNT')).count;
    },
    async mergeUser(from, to) {
      if (from === to) return { moved: 0 };
      const { items } = await query(user(from), '');
      for (const it of items) {
        const { pk: _pk, ...rest } = it;
        try {
          await db.send(new PutCommand({ TableName: table, Item: { ...rest, pk: user(to) }, ConditionExpression: 'attribute_not_exists(pk)' }));
        } catch (e) {
          if ((e as { name?: string }).name !== 'ConditionalCheckFailedException') throw e; // `to` has it already: keep theirs
        }
      }
      for (const it of items) await db.send(new DeleteCommand({ TableName: table, Key: { pk: it.pk, sk: it.sk } }));
      return { moved: items.length };
    },
    async deleteUser(sub) {
      const { items } = await query(user(sub), '');
      for (const it of items) await db.send(new DeleteCommand({ TableName: table, Key: { pk: it.pk, sk: it.sk } }));
    },
  };
}
