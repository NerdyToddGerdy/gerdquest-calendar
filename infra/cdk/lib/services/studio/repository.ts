import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, GetCommand, PutCommand, UpdateCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { DraftStatus, RightsConfirmation } from '@gerdquest/api-types/studio';
import { queryAll } from '../../shared/dynamo.js';

// Studio table (ADR 0005, 0007). Owned by this service alone:
//
//   DRAFTS   DRAFT#<id>    owner (sub), title, status, revision, problems, updated, note?, testers?, builtIn?, ownerEmail?
//   IMAGES   IMG#<hash>    uploader (sub), at
//
// Drafts are few (a handful of invited creators, at most MAX_DRAFTS_PER_CREATOR
// each), so one partition holds them all and lists filter by owner. The pack
// itself is in the drafts bucket (it can be larger than an item may be).

export interface DraftRow {
  id: string;
  owner: string;
  title: string;
  status: DraftStatus;
  revision: number;
  problems: number;
  updated: string;
  note?: string;
  /** Email addresses (lower case) it is shared with, to read and play-test. */
  testers?: string[];
  /** The creator's rights confirmation from the last time it was sent for review. */
  rights?: RightsConfirmation;
  /** A built-in campaign's id (ADR 0011); its owner is BUILT_IN_OWNER. */
  builtIn?: string;
  /** The pack's own campaign id as last saved (what it is published and counted under), for the Admin tab's analytics. */
  campaignId?: string;
  /** The creator's email address, recorded when they create or list their drafts; shown to admins. */
  ownerEmail?: string;
}

/** The owner of every built-in campaign's draft: no account, so it counts against nobody's limit; owners edit it. */
export const BUILT_IN_OWNER = 'builtin';

export interface StudioRepository {
  list(): Promise<DraftRow[]>;
  get(id: string): Promise<DraftRow | null>;
  create(row: DraftRow): Promise<void>;
  /** Saves new fields if the stored revision is still `revision` (and bumps it); false if it moved on. */
  save(id: string, revision: number, fields: Pick<DraftRow, 'title' | 'problems' | 'updated' | 'campaignId'> & { status: DraftStatus }): Promise<DraftRow | false>;
  /** Moves a draft from one of `from` to `to` (recording `rights` if given); false if it wasn't in one of them. */
  setStatus(id: string, from: DraftStatus[], to: DraftStatus, updated: string, note?: string, rights?: RightsConfirmation): Promise<boolean>;
  /** Replaces who the draft is shared with; leaves its revision alone (sharing isn't an edit). False if there's no such draft. */
  setTesters(id: string, testers: string[]): Promise<boolean>;
  /** Records the creator's email address on a draft (no revision change). */
  setOwnerEmail(id: string, email: string): Promise<void>;
  /** Gives every draft of `from` to `to` (AccountsMerged). */
  reassign(from: string, to: string): Promise<number>;
  remove(id: string): Promise<void>;
  /** Records an uploaded image; false if it was already there. */
  addImage(hash: string, uploader: string, at: string): Promise<boolean>;
  hasImage(hash: string): Promise<boolean>;
}

const DRAFTS = 'DRAFTS';
const draftSk = (id: string) => `DRAFT#${id}`;

const failedCondition = (e: unknown) => e instanceof ConditionalCheckFailedException || (e as { name?: string })?.name === 'ConditionalCheckFailedException';

export function studioRepository(db: DynamoDBDocumentClient, table: string): StudioRepository {
  const strip = (item: Record<string, unknown>): DraftRow => {
    const { pk: _pk, sk: _sk, ...row } = item;
    return row as unknown as DraftRow;
  };

  return {
    async list() {
      return (await queryAll(db, table, DRAFTS, { prefix: 'DRAFT#' })).items.map(strip);
    },

    async get(id) {
      const item = (await db.send(new GetCommand({ TableName: table, Key: { pk: DRAFTS, sk: draftSk(id) } }))).Item;
      return item ? strip(item) : null;
    },

    async create(row) {
      await db.send(new PutCommand({ TableName: table, Item: { pk: DRAFTS, sk: draftSk(row.id), ...row }, ConditionExpression: 'attribute_not_exists(pk)' }));
    },

    async save(id, revision, f) {
      try {
        const out = await db.send(
          new UpdateCommand({
            TableName: table,
            Key: { pk: DRAFTS, sk: draftSk(id) },
            UpdateExpression: `SET title = :t, problems = :p, updated = :u, #s = :s, revision = revision + :one${f.campaignId ? ', campaignId = :c' : ''}`,
            ConditionExpression: 'attribute_exists(pk) AND revision = :r',
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: { ':t': f.title, ':p': f.problems, ':u': f.updated, ':s': f.status, ':r': revision, ':one': 1, ...(f.campaignId ? { ':c': f.campaignId } : {}) },
            ReturnValues: 'ALL_NEW',
          }),
        );
        return strip(out.Attributes!);
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async setStatus(id, from, to, updated, note, rights) {
      const values: Record<string, unknown> = { ':to': to, ':u': updated };
      from.forEach((s, i) => (values[`:f${i}`] = s));
      if (note !== undefined) values[':n'] = note;
      if (rights) values[':r'] = rights;
      try {
        await db.send(
          new UpdateCommand({
            TableName: table,
            Key: { pk: DRAFTS, sk: draftSk(id) },
            UpdateExpression: `SET #s = :to, updated = :u${note !== undefined ? ', note = :n' : ''}${rights ? ', rights = :r' : ''}`,
            ConditionExpression: `attribute_exists(pk) AND #s IN (${from.map((_, i) => `:f${i}`).join(', ')})`,
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: values,
          }),
        );
        return true;
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async setTesters(id, testers) {
      try {
        await db.send(
          new UpdateCommand({
            TableName: table,
            Key: { pk: DRAFTS, sk: draftSk(id) },
            ConditionExpression: 'attribute_exists(pk)',
            ...(testers.length ? { UpdateExpression: 'SET testers = :t', ExpressionAttributeValues: { ':t': testers } } : { UpdateExpression: 'REMOVE testers' }),
          }),
        );
        return true;
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async setOwnerEmail(id, email) {
      try {
        await db.send(
          new UpdateCommand({ TableName: table, Key: { pk: DRAFTS, sk: draftSk(id) }, UpdateExpression: 'SET ownerEmail = :e', ConditionExpression: 'attribute_exists(pk)', ExpressionAttributeValues: { ':e': email } }),
        );
      } catch (e) {
        if (!failedCondition(e)) throw e;
      }
    },

    async reassign(from, to) {
      const mine = (await this.list()).filter((d) => d.owner === from);
      for (const d of mine) {
        await db.send(
          new UpdateCommand({ TableName: table, Key: { pk: DRAFTS, sk: draftSk(d.id) }, UpdateExpression: 'SET #o = :to', ExpressionAttributeNames: { '#o': 'owner' }, ExpressionAttributeValues: { ':to': to } }),
        );
      }
      return mine.length;
    },

    async remove(id) {
      await db.send(new DeleteCommand({ TableName: table, Key: { pk: DRAFTS, sk: draftSk(id) } }));
    },

    async addImage(hash, uploader, at) {
      try {
        await db.send(new PutCommand({ TableName: table, Item: { pk: 'IMAGES', sk: `IMG#${hash}`, uploader, at }, ConditionExpression: 'attribute_not_exists(pk)' }));
        return true;
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async hasImage(hash) {
      return !!(await db.send(new GetCommand({ TableName: table, Key: { pk: 'IMAGES', sk: `IMG#${hash}` }, ProjectionExpression: 'pk' }))).Item;
    },
  };
}
