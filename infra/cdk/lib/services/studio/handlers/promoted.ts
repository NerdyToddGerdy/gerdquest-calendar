import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import { recordPromotionResult, type PromotionResultEvent } from '../promote.js';
import { studioRepository, type StudioRepository } from '../repository.js';

// CampaignPromotionResult (from the stage a campaign was sent to): record on
// the sent draft whether it arrived ready to publish, needing fixes, or was
// refused, so its row says so.

export function makeHandler(repo: StudioRepository) {
  return async (event: EventBridgeEvent<'CampaignPromotionResult', PromotionResultEvent>) => {
    const recorded = await recordPromotionResult(event.detail, repo);
    console.log(JSON.stringify({ msg: recorded ? 'promotion result recorded' : 'promotion result ignored (older send or draft gone)', ...event.detail }));
  };
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: EventBridgeEvent<'CampaignPromotionResult', PromotionResultEvent>) {
  live ??= makeHandler(studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!));
  return live(event);
}
