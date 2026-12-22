import { randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import { sources } from '../../../shared/contracts.js';
import { promotionResult, receivePromotion, type PromoteDeps, type Promotion, type PromotionResultEvent } from '../promote.js';
import { studioRepository } from '../repository.js';
import { s3StudioStore } from '../store.js';

// CampaignPromoted (from the previous stage's studio): store the campaign here,
// ready to publish, and tell the sending stage what happened
// (CampaignPromotionResult, on its bus). A refusal is logged and sent back, not
// thrown: sending it again won't change it. A failed fetch throws, so
// EventBridge retries.

export function makeHandler(deps: PromoteDeps & { report?: (r: PromotionResultEvent) => Promise<void> }) {
  return async (event: EventBridgeEvent<'CampaignPromoted', Promotion>) => {
    const out = await receivePromotion(event.detail, deps);
    const fields = { campaignId: event.detail.campaignId, from: event.detail.from, by: event.detail.by, ...out };
    if (out.outcome === 'refused') console.error(JSON.stringify({ msg: 'promotion refused', ...fields }));
    else console.log(JSON.stringify({ msg: 'promotion stored', ...fields }));
    await deps.report?.(promotionResult(event.detail, out, deps.now().toISOString()));
  };
}

const events = new EventBridgeClient({});
async function report(r: PromotionResultEvent): Promise<void> {
  const bus = process.env.RESULT_BUS;
  if (!bus) return;
  const out = await events.send(new PutEventsCommand({ Entries: [{ EventBusName: bus, Source: sources.studio, DetailType: 'CampaignPromotionResult', Detail: JSON.stringify(r) }] }));
  if (out.FailedEntryCount) throw new Error(`CampaignPromotionResult not sent: ${out.Entries?.[0]?.ErrorCode ?? 'unknown'}`);
}

async function fetchBytes(url: string): Promise<Uint8Array | null> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET ${new URL(url).host}${new URL(url).pathname}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

let live: ReturnType<typeof makeHandler> | undefined;

export async function handler(event: EventBridgeEvent<'CampaignPromoted', Promotion>) {
  live ??= makeHandler({
    repo: studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), process.env.TABLE_NAME!),
    store: s3StudioStore(new S3Client({}), process.env.DRAFTS_BUCKET!, process.env.ASSETS_BUCKET!),
    stage: process.env.STAGE as 'dev' | 'prod',
    fetchBytes,
    now: () => new Date(),
    newId: () => randomBytes(16).toString('base64url'),
    report,
  });
  return live(event);
}
