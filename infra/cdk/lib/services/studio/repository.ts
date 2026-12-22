import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, GetCommand, PutCommand, UpdateCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { CreatorRequestStatus, DraftStatus, PublishedRecord, RightsConfirmation, StageCopy } from '@gerdquest/api-types/studio';
import { queryAll } from '../../shared/dynamo.js';

// Studio table (ADR 0005, 0007). Owned by this service alone:
//
//   DRAFTS   DRAFT#<id>    owner (sub), title, status, revision, problems, updated, note?, testers?, builtIn?, ownerEmail?, published?, sentTo?, sentFrom?, packKey?
//   IMAGES   IMG#<hash>    uploader (sub), at
//   REQUESTS REQ#<sub>     sub, email, message?, at, status (pending | dismissed), decided?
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
  /** Which stored pack is this draft's (store.ts); none for one last saved before 0.76.9. */
  packKey?: string;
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
  /** The live version, once published; kept while a newer version is written. */
  published?: PublishedRecord;
  /** Sent on to the next stage's studio. */
  sentTo?: StageCopy;
  /** Arrived from the previous stage's studio. */
  sentFrom?: StageCopy;
}

/** A player's request to become a creator (one per account). */
export interface CreatorRequestRow {
  sub: string;
  email: string;
  message?: string;
  at: string;
  status: CreatorRequestStatus;
  /** When an admin dismissed it. */
  decided?: string;
}

/** The owner of every built-in campaign's draft: no account, so it counts against nobody's limit; owners edit it. */
export const BUILT_IN_OWNER = 'builtin';

/**
 * The owner of a draft that arrived from another stage before its creator has
 * signed in here: it is theirs (by email) the first time they list their drafts.
 */
export const pendingOwner = (email: string) => `pending:${email.trim().toLowerCase()}`;
export const isPendingOwner = (owner: string) => owner.startsWith('pending:');

export interface StudioRepository {
  list(): Promise<DraftRow[]>;
  get(id: string): Promise<DraftRow | null>;
  create(row: DraftRow): Promise<void>;
  /** Saves new fields if the stored revision is still `revision` (and bumps it); false if it moved on. */
  save(id: string, revision: number, fields: Pick<DraftRow, 'title' | 'problems' | 'updated' | 'campaignId'> & { status: DraftStatus; packKey: string }): Promise<DraftRow | false>;
  /** Points a draft nobody has edited at a new pack without counting as an edit; false if its revision isn't `revision`. */
  setPack(id: string, revision: number, packKey: string): Promise<boolean>;
  /** Moves a draft from one of `from` to `to` (recording `rights` and `published` if given); false if it wasn't in one of them, or isn't at `revision` (when given). */
  setStatus(id: string, from: readonly DraftStatus[], to: DraftStatus, updated: string, note?: string, rights?: RightsConfirmation, published?: PublishedRecord, revision?: number): Promise<boolean>;
  /** Replaces who the draft is shared with; leaves its revision alone (sharing isn't an edit). False if there's no such draft. */
  setTesters(id: string, testers: string[]): Promise<boolean>;
  /** Records the creator's email address on a draft (no revision change). */
  setOwnerEmail(id: string, email: string): Promise<void>;
  /** Records a copy between stages on a draft (no revision change). */
  setSent(id: string, field: 'sentTo' | 'sentFrom', copy: StageCopy): Promise<void>;
  /** Gives one draft to `owner` (with their email, or none); no revision change. */
  setOwner(id: string, owner: string, email?: string): Promise<void>;
  /** Gives every draft of `from` to `to` (AccountsMerged). */
  reassign(from: string, to: string): Promise<number>;
  remove(id: string): Promise<void>;
  /** Records an uploaded image; false if it was already there. */
  addImage(hash: string, uploader: string, at: string): Promise<boolean>;
  hasImage(hash: string): Promise<boolean>;
  /** Every creator request (few: pending ones are capped). */
  listRequests(): Promise<CreatorRequestRow[]>;
  getRequest(sub: string): Promise<CreatorRequestRow | null>;
  /** Stores a pending request unless this account has one pending already; false if it had. */
  putRequest(row: CreatorRequestRow): Promise<boolean>;
  /** Marks a pending request dismissed, dropping its message; false if it wasn't pending. */
  dismissRequest(sub: string, decided: string): Promise<boolean>;
  removeRequest(sub: string): Promise<void>;
}

const DRAFTS = 'DRAFTS';
const REQUESTS = 'REQUESTS';
const requestSk = (sub: string) => `REQ#${sub}`;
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
            UpdateExpression: `SET title = :t, problems = :p, updated = :u, #s = :s, revision = revision + :one, packKey = :k${f.campaignId ? ', campaignId = :c' : ''}`,
            ConditionExpression: 'attribute_exists(pk) AND revision = :r',
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: { ':t': f.title, ':p': f.problems, ':u': f.updated, ':s': f.status, ':r': revision, ':one': 1, ':k': f.packKey, ...(f.campaignId ? { ':c': f.campaignId } : {}) },
            ReturnValues: 'ALL_NEW',
          }),
        );
        return strip(out.Attributes!);
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async setPack(id, revision, packKey) {
      try {
        await db.send(
          new UpdateCommand({ TableName: table, Key: { pk: DRAFTS, sk: draftSk(id) }, UpdateExpression: 'SET packKey = :k', ConditionExpression: 'attribute_exists(pk) AND revision = :r', ExpressionAttributeValues: { ':k': packKey, ':r': revision } }),
        );
        return true;
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async setStatus(id, from, to, updated, note, rights, published, revision) {
      const values: Record<string, unknown> = { ':to': to, ':u': updated };
      from.forEach((s, i) => (values[`:f${i}`] = s));
      if (note !== undefined) values[':n'] = note;
      if (rights) values[':r'] = rights;
      if (published) values[':pub'] = published;
      if (revision !== undefined) values[':rev'] = revision;
      try {
        await db.send(
          new UpdateCommand({
            TableName: table,
            Key: { pk: DRAFTS, sk: draftSk(id) },
            UpdateExpression: `SET #s = :to, updated = :u${note !== undefined ? ', note = :n' : ''}${rights ? ', rights = :r' : ''}${published ? ', published = :pub' : ''}`,
            ConditionExpression: `attribute_exists(pk) AND #s IN (${from.map((_, i) => `:f${i}`).join(', ')})${revision !== undefined ? ' AND revision = :rev' : ''}`,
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

    async setSent(id, field, copy) {
      await db.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: DRAFTS, sk: draftSk(id) },
          UpdateExpression: 'SET #f = :c',
          ConditionExpression: 'attribute_exists(pk)',
          ExpressionAttributeNames: { '#f': field },
          ExpressionAttributeValues: { ':c': copy },
        }),
      );
    },

    async setOwner(id, owner, email) {
      await db.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: DRAFTS, sk: draftSk(id) },
          UpdateExpression: email ? 'SET #o = :o, ownerEmail = :e' : 'SET #o = :o REMOVE ownerEmail',
          ConditionExpression: 'attribute_exists(pk)',
          ExpressionAttributeNames: { '#o': 'owner' },
          ExpressionAttributeValues: { ':o': owner, ...(email ? { ':e': email } : {}) },
        }),
      );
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

    async listRequests() {
      return (await queryAll(db, table, REQUESTS, { prefix: 'REQ#' })).items.map((i) => strip(i) as unknown as CreatorRequestRow);
    },

    async getRequest(sub) {
      const item = (await db.send(new GetCommand({ TableName: table, Key: { pk: REQUESTS, sk: requestSk(sub) } }))).Item;
      return item ? (strip(item) as unknown as CreatorRequestRow) : null;
    },

    async putRequest(row) {
      try {
        await db.send(
          new PutCommand({
            TableName: table,
            Item: { pk: REQUESTS, sk: requestSk(row.sub), ...row },
            ConditionExpression: 'attribute_not_exists(pk) OR #s <> :pending',
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: { ':pending': 'pending' },
          }),
        );
        return true;
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async dismissRequest(sub, decided) {
      try {
        await db.send(
          new UpdateCommand({
            TableName: table,
            Key: { pk: REQUESTS, sk: requestSk(sub) },
            UpdateExpression: 'SET #s = :d, decided = :at REMOVE message',
            ConditionExpression: 'attribute_exists(pk) AND #s = :pending',
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: { ':d': 'dismissed', ':at': decided, ':pending': 'pending' },
          }),
        );
        return true;
      } catch (e) {
        if (failedCondition(e)) return false;
        throw e;
      }
    },

    async removeRequest(sub) {
      await db.send(new DeleteCommand({ TableName: table, Key: { pk: REQUESTS, sk: requestSk(sub) } }));
    },

    async hasImage(hash) {
      return !!(await db.send(new GetCommand({ TableName: table, Key: { pk: 'IMAGES', sk: `IMG#${hash}` }, ProjectionExpression: 'pk' }))).Item;
    },
  };
}
