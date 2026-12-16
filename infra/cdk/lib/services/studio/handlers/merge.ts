import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import type { Events } from '../../../shared/contracts.js';
import { studioRepository, type StudioRepository } from '../repository.js';

// AccountsMerged (from identity): the Google account's drafts (and a creator
// request) move to the email account. Group membership is identity's own business. Throws so
// EventBridge retries.

export function makeHandler(repo: StudioRepository) {
  return async (event: EventBridgeEvent<'AccountsMerged', Events['AccountsMerged']>) => {
    const { from, to } = event.detail;
    if (!from || !to) throw new Error('AccountsMerged without from/to');
    const moved = await repo.reassign(from, to);
    // A creator request follows too, unless the account it joined has one of its own.
    const asked = await repo.getRequest(from);
    if (asked) {
      if (!(await repo.getRequest(to))) await repo.putRequest({ ...asked, sub: to });
      await repo.removeRequest(from);
    }
    console.log(JSON.stringify({ msg: 'accounts merged', moved, request: !!asked }));
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: EventBridgeEvent<'AccountsMerged', Events['AccountsMerged']>) {
  live ??= makeHandler(studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
