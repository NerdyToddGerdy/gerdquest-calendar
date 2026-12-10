import { gunzipSync, gzipSync } from 'node:zlib';
import { ConditionalCheckFailedException, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, GetCommand, PutCommand, TransactWriteCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { queryAll } from '../../shared/dynamo.js';
import type { CalendarBody, SettingsBody, SlotMeta } from '@gerdquest/api-types/saves';

// The only code that builds keys for the saves table (ADR 0004 "DynamoDB
// design"). Every method takes the caller's verified `sub` first and puts it in
// the partition key, so one player can never name another's items.
//
//   USER#<sub>  SLOT#<slotId>   slot meta (listed without bodies)
//   USER#<sub>  SAVE#<slotId>   gzipped StoredState JSON
//   USER#<sub>  CALENDAR        calendar notes
//   USER#<sub>  SETTINGS        time zone and preferences
//   USER#<sub>  PROGRESS        gzipped desk progress

export class Conflict extends Error {
  constructor(readonly rev: number, readonly meta?: SlotMeta) {
    super('conflict');
  }
}

const pk = (sub: string) => {
  if (!sub) throw new Error('missing sub');
  return `USER#${sub}`;
};

const pack = (value: unknown) => gzipSync(Buffer.from(JSON.stringify(value)));
const unpack = (body: Uint8Array) => JSON.parse(gunzipSync(body).toString('utf8')) as unknown;

const toMeta = (item: Record<string, unknown>): SlotMeta => ({
  slotId: String(item.slotId),
  campaignId: String(item.campaignId),
  startDate: String(item.startDate),
  heroName: String(item.heroName),
  updated: Number(item.updated),
  rev: Number(item.rev),
});

const cancelledOnCondition = (e: unknown) =>
  e instanceof TransactionCanceledException && (e.CancellationReasons ?? []).some((r) => r.Code === 'ConditionalCheckFailed');

export function savesRepository(db: DynamoDBDocumentClient, table: string) {
  const getItem = async (sub: string, sk: string) => (await db.send(new GetCommand({ TableName: table, Key: { pk: pk(sub), sk } }))).Item;

  const currentRev = async (sub: string, sk: string) => Number((await getItem(sub, sk))?.rev ?? 0);

  return {
    async listSlots(sub: string): Promise<SlotMeta[]> {
      return (await queryAll(db, table, pk(sub), { prefix: 'SLOT#' })).items.map(toMeta);
    },

    async getSlot(sub: string, slotId: string): Promise<{ meta: SlotMeta; state: unknown } | null> {
      const [meta, save] = await Promise.all([getItem(sub, `SLOT#${slotId}`), getItem(sub, `SAVE#${slotId}`)]);
      if (!meta || !save) return null;
      return { meta: toMeta(meta), state: unpack(save.body as Uint8Array) };
    },

    /** Writes meta and body together if the stored rev is `expected` (0: must not exist). Returns the new rev. */
    async putSlot(sub: string, meta: Omit<SlotMeta, 'rev'>, state: unknown, expected: number): Promise<number> {
      const rev = expected + 1;
      const condition =
        expected === 0
          ? { ConditionExpression: 'attribute_not_exists(pk)' }
          : { ConditionExpression: 'rev = :expected', ExpressionAttributeValues: { ':expected': expected } };
      try {
        await db.send(
          new TransactWriteCommand({
            TransactItems: [
              { Put: { TableName: table, Item: { pk: pk(sub), sk: `SLOT#${meta.slotId}`, ...meta, rev, schema: 2 }, ...condition } },
              { Put: { TableName: table, Item: { pk: pk(sub), sk: `SAVE#${meta.slotId}`, body: pack(state), rev } } },
            ],
          }),
        );
        return rev;
      } catch (e) {
        if (!cancelledOnCondition(e)) throw e;
        const now = await getItem(sub, `SLOT#${meta.slotId}`);
        throw new Conflict(Number(now?.rev ?? 0), now ? toMeta(now) : undefined);
      }
    },

    /** True if the slot existed. */
    async deleteSlot(sub: string, slotId: string): Promise<boolean> {
      const existed = await getItem(sub, `SLOT#${slotId}`);
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            { Delete: { TableName: table, Key: { pk: pk(sub), sk: `SLOT#${slotId}` } } },
            { Delete: { TableName: table, Key: { pk: pk(sub), sk: `SAVE#${slotId}` } } },
          ],
        }),
      );
      return !!existed;
    },

    async getCalendar(sub: string): Promise<CalendarBody> {
      const item = await getItem(sub, 'CALENDAR');
      return { entries: (item?.entries as CalendarBody['entries']) ?? [] };
    },

    async putCalendar(sub: string, body: CalendarBody): Promise<void> {
      await db.send(new PutCommand({ TableName: table, Item: { pk: pk(sub), sk: 'CALENDAR', entries: body.entries, updated: Date.now() } }));
    },

    async getSettings(sub: string): Promise<SettingsBody | null> {
      const item = await getItem(sub, 'SETTINGS');
      return item ? { timezone: String(item.timezone), prefs: (item.prefs as SettingsBody['prefs']) ?? {} } : null;
    },

    async putSettings(sub: string, body: SettingsBody): Promise<void> {
      await db.send(new PutCommand({ TableName: table, Item: { pk: pk(sub), sk: 'SETTINGS', ...body } }));
    },

    async getProgress(sub: string): Promise<{ progress: unknown; rev: number } | null> {
      const item = await getItem(sub, 'PROGRESS');
      return item ? { progress: unpack(item.body as Uint8Array), rev: Number(item.rev) } : null;
    },

    async putProgress(sub: string, progress: unknown, expected: number): Promise<number> {
      const rev = expected + 1;
      try {
        await db.send(
          new PutCommand({
            TableName: table,
            Item: { pk: pk(sub), sk: 'PROGRESS', body: pack(progress), rev },
            ...(expected === 0
              ? { ConditionExpression: 'attribute_not_exists(pk)' }
              : { ConditionExpression: 'rev = :expected', ExpressionAttributeValues: { ':expected': expected } }),
          }),
        );
        return rev;
      } catch (e) {
        if (!(e instanceof ConditionalCheckFailedException)) throw e;
        throw new Conflict(await currentRev(sub, 'PROGRESS'));
      }
    },

    /**
     * Two accounts became one (AccountsMerged): move everything of `from` onto
     * `to`, losing nothing, then delete `from`'s copies.
     *   - slots: a run only `from` has is copied as is; where both have the
     *     same run (same campaign and start date), the one further along stays
     *     (finished, then the later page, then the newer save). No limit on
     *     how many runs an account may hold applies here.
     *   - progress: `combine` (the engine's mergeProgress: a union).
     *   - calendar notes: a union by note id; settings: `to`'s, if it has any.
     *   - anything else: copied when `to` has no item with that key.
     * Safe to run again: a second run finds nothing left under `from`.
     */
    async mergeUser(from: string, to: string, combine: (a: unknown, b: unknown) => unknown): Promise<{ moved: number }> {
      if (from === to) return { moved: 0 };
      const { items } = await queryAll(db, table, pk(from));
      const byKey = new Map(items.map((i) => [String(i.sk), i]));
      const put = (item: Record<string, unknown>) => db.send(new PutCommand({ TableName: table, Item: { ...item, pk: pk(to) } }));
      const ahead = (a: { finished?: unknown; dayIndex?: unknown }, aUpdated: number, b: { finished?: unknown; dayIndex?: unknown }, bUpdated: number) => {
        const score = (s: { finished?: unknown; dayIndex?: unknown }) => [s.finished ? 1 : 0, Number(s.dayIndex ?? 0)];
        const [af, ad] = score(a);
        const [bf, bd] = score(b);
        return af !== bf ? af > bf : ad !== bd ? ad > bd : aUpdated > bUpdated;
      };

      for (const [sk, item] of byKey) {
        if (sk.startsWith('SLOT#')) {
          const slotId = sk.slice('SLOT#'.length);
          const save = byKey.get(`SAVE#${slotId}`);
          if (!save) continue;
          const mine = await getItem(to, sk);
          const mineSave = mine && (await getItem(to, `SAVE#${slotId}`));
          if (mine && mineSave) {
            const theirs = unpack(save.body as Uint8Array) as Record<string, unknown>;
            const kept = unpack(mineSave.body as Uint8Array) as Record<string, unknown>;
            if (!ahead(theirs, Number(item.updated), kept, Number(mine.updated))) continue;
          }
          // A new rev and time, so every device sees the merged copy as the newest.
          const rev = Number(mine?.rev ?? 0) + 1;
          const updated = Math.max(Date.now(), Number(mine?.updated ?? 0) + 1);
          await put({ ...save, rev });
          await put({ ...item, rev, updated });
        } else if (sk === 'PROGRESS') {
          const mine = await getItem(to, sk);
          const progress = mine ? combine(unpack(mine.body as Uint8Array), unpack(item.body as Uint8Array)) : unpack(item.body as Uint8Array);
          await put({ sk, body: pack(progress), rev: Number(mine?.rev ?? 0) + 1 });
        } else if (sk === 'CALENDAR') {
          const mine = await getItem(to, sk);
          const entries = [...((mine?.entries as { id: string }[]) ?? [])];
          const seen = new Set(entries.map((e) => e.id));
          for (const e of (item.entries as { id: string }[]) ?? []) if (!seen.has(e.id)) entries.push(e);
          await put({ sk, entries, updated: Date.now() });
        } else if (!sk.startsWith('SAVE#') && !(await getItem(to, sk))) {
          await put(item);
        }
      }

      for (const item of items) await db.send(new DeleteCommand({ TableName: table, Key: { pk: item.pk, sk: item.sk } }));
      return { moved: items.length };
    },

    /** Everything this player has here (account deletion, a later step of #2). */
    async deleteEverything(sub: string): Promise<number> {
      const { items } = await queryAll(db, table, pk(sub), { projection: 'pk, sk' });
      for (const item of items) await db.send(new DeleteCommand({ TableName: table, Key: { pk: item.pk, sk: item.sk } }));
      return items.length;
    },
  };
}

export type SavesRepository = ReturnType<typeof savesRepository>;
