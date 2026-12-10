import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import type { Events } from '../../../shared/contracts.js';
import { commerceRepository, type CommerceRepository } from '../repository.js';

// AccountsMerged (from identity): the Google account's campaigns (entitlements)
// and registered runs move onto the email account. Throws so EventBridge retries.

export function makeHandler(repo: CommerceRepository) {
  return async (event: EventBridgeEvent<'AccountsMerged', Events['AccountsMerged']>) => {
    const { from, to } = event.detail;
    if (!from || !to) throw new Error('AccountsMerged without from/to');
    const { moved } = await repo.mergeUser(from, to);
    console.log(JSON.stringify({ msg: 'accounts merged', moved }));
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: EventBridgeEvent<'AccountsMerged', Events['AccountsMerged']>) {
  live ??= makeHandler(commerceRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
