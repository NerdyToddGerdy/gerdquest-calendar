import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import type { EventBridgeEvent } from 'aws-lambda';
import type { Events } from '../../../shared/contracts.js';
import { studioRepository, type StudioRepository } from '../repository.js';
import type { Announce } from '../announce.js';
import { busAnnouncer } from '../announce.js';

// AccountsMerged (from identity): the Google account's drafts (and a creator
// request) move to the email account. Group membership is identity's own business. Throws so
// EventBridge retries. Each published campaign that moved is announced again
// (CampaignOwnerSet), so its numbers follow it to the account it joined.

export function makeHandler(repo: StudioRepository, announceOwner: Announce = async () => {}) {
  return async (event: EventBridgeEvent<'AccountsMerged', Events['AccountsMerged']>) => {
    const { from, to } = event.detail;
    if (!from || !to) throw new Error('AccountsMerged without from/to');
    const published = (await repo.list()).filter((d) => d.owner === from && d.published);
    const moved = await repo.reassign(from, to);
    for (const d of published) await announceOwner({ campaignId: d.published!.campaignId, owner: to });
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
  live ??= makeHandler(studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!), busAnnouncer(new EventBridgeClient({}), process.env.BUS_NAME!));
  return live(event);
}
