import { PutEventsCommand, type EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { sources, type Events } from '../../shared/contracts.js';

/** Says who owns a published campaign (CampaignOwnerSet), for creator-visible analytics (ADR 0013). */
export type Announce = (detail: Events['CampaignOwnerSet']) => Promise<void>;

/** Publishes CampaignOwnerSet on the shared bus; throws if it wasn't taken, so the caller sees the error (or EventBridge retries). */
export function busAnnouncer(bus: EventBridgeClient, busName: string): Announce {
  return async (detail) => {
    const out = await bus.send(new PutEventsCommand({ Entries: [{ EventBusName: busName, Source: sources.studio, DetailType: 'CampaignOwnerSet', Detail: JSON.stringify(detail) }] }));
    if (out.FailedEntryCount) throw new Error(`CampaignOwnerSet not published: ${out.Entries?.[0]?.ErrorCode}`);
  };
}
