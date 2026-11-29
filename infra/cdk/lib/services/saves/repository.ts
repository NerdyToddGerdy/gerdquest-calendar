import { gunzipSync, gzipSync } from 'node:zlib';
import { ConditionalCheckFailedException, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, GetCommand, PutCommand, QueryCommand, TransactWriteCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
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
      const out: SlotMeta[] = [];
      let start: Record<string, unknown> | undefined;
      do {
        const page = await db.send(
          new QueryCommand({
            TableName: table,
            KeyConditionExpression: 'pk = :pk AND begins_with(sk, :slot)',
            ExpressionAttributeValues: { ':pk': pk(sub), ':slot': 'SLOT#' },
            ExclusiveStartKey: start,
          }),
        );
        for (const item of page.Items ?? []) out.push(toMeta(item));
        start = page.LastEvaluatedKey;
      } while (start);
      return out;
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

    /** Everything this player has here (account deletion, a later step of #2). */
    async deleteEverything(sub: string): Promise<number> {
      let removed = 0;
      let start: Record<string, unknown> | undefined;
      do {
        const page = await db.send(
          new QueryCommand({
            TableName: table,
            KeyConditionExpression: 'pk = :pk',
            ExpressionAttributeValues: { ':pk': pk(sub) },
            ProjectionExpression: 'pk, sk',
            ExclusiveStartKey: start,
          }),
        );
        for (const item of page.Items ?? []) {
          await db.send(new DeleteCommand({ TableName: table, Key: { pk: item.pk, sk: item.sk } }));
          removed++;
        }
        start = page.LastEvaluatedKey;
      } while (start);
      return removed;
    },
  };
}

export type SavesRepository = ReturnType<typeof savesRepository>;
