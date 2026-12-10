import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import { mergeProgress, sanitizeProgress } from '@questender/engine/progress';
import type { Events } from '../../../shared/contracts.js';
import { savesRepository, type SavesRepository } from '../repository.js';

// AccountsMerged (from identity): the Google account's saves move onto the
// email account. Throws on failure so EventBridge retries (then the queue).

export const combineProgress = (a: unknown, b: unknown) => mergeProgress(sanitizeProgress(a), sanitizeProgress(b));

export function makeHandler(repo: SavesRepository) {
  return async (event: EventBridgeEvent<'AccountsMerged', Events['AccountsMerged']>) => {
    const { from, to } = event.detail;
    if (!from || !to) throw new Error('AccountsMerged without from/to');
    const { moved } = await repo.mergeUser(from, to, combineProgress);
    console.log(JSON.stringify({ msg: 'accounts merged', moved }));
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: EventBridgeEvent<'AccountsMerged', Events['AccountsMerged']>) {
  live ??= makeHandler(savesRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
