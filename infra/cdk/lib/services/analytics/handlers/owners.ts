import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import type { Events } from '../../../shared/contracts.js';
import { OWNER_SK_PREFIX, OWNERS_PK } from '../owners.js';

// CampaignOwnerSet (from the studio): record who owns a published campaign,
// or forget it when it has no owner. Idempotent: the last word wins. Throws so
// EventBridge retries.

export interface OwnerStore {
  set(campaignId: string, owner: string): Promise<void>;
  clear(campaignId: string): Promise<void>;
}

export function dynamoOwnerStore(doc: DynamoDBDocumentClient, table: string): OwnerStore {
  const Key = (id: string) => ({ pk: OWNERS_PK, sk: `${OWNER_SK_PREFIX}${id}` });
  return {
    set: async (id, owner) => void (await doc.send(new PutCommand({ TableName: table, Item: { ...Key(id), owner } }))),
    clear: async (id) => void (await doc.send(new DeleteCommand({ TableName: table, Key: Key(id) }))),
  };
}

const CAMPAIGN_ID = /^[a-z0-9-]{1,64}$/;

export function makeHandler(store: OwnerStore) {
  return async (event: EventBridgeEvent<'CampaignOwnerSet', Events['CampaignOwnerSet']>) => {
    const { campaignId, owner } = event.detail ?? ({} as Events['CampaignOwnerSet']);
    if (!campaignId || !CAMPAIGN_ID.test(campaignId)) throw new Error('CampaignOwnerSet without a campaign id');
    if (owner) await store.set(campaignId, owner);
    else await store.clear(campaignId);
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: EventBridgeEvent<'CampaignOwnerSet', Events['CampaignOwnerSet']>) {
  live ??= makeHandler(dynamoOwnerStore(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
