// The only things services share: where to find each other's public values
// (SSM parameter names) and the shape of the events they publish.
//
// Services never import another service's code, never read another service's
// table, and never use CloudFormation exports (Fn::ImportValue). Values are
// handed over through SSM parameters, resolved at deploy time, so any stack
// can be redeployed or replaced on its own. See docs/adr/0005-service-boundaries.md.

import type { PromotionResult, RightsConfirmation } from '@gerdquest/api-types/studio';
import type { Stage } from './config.js';

export const params = {
  /** Platform: name of the shared EventBridge bus. */
  eventBusName: (s: Stage) => `/gerdquest/${s}/platform/event-bus-name`,
  /** Identity: JWT issuer URL of the user pool. */
  identityIssuer: (s: Stage) => `/gerdquest/${s}/identity/issuer`,
  /** Identity: id of the public (PKCE) web client; the JWT audience. */
  identityWebClientId: (s: Stage) => `/gerdquest/${s}/identity/web-client-id`,
  /** Identity: base URL of the account API (linking Google to an email account). */
  identityApiUrl: (s: Stage) => `/gerdquest/${s}/identity/api-url`,
  /** Identity: managed-login base URL for the web client. */
  identityLoginUrl: (s: Stage) => `/gerdquest/${s}/identity/login-url`,
  /** Saves: base URL of the saves API. */
  savesApiUrl: (s: Stage) => `/gerdquest/${s}/saves/api-url`,
  /** Analytics: base URL of the public events endpoint (the game's VITE_ANALYTICS_URL). */
  analyticsApiUrl: (s: Stage) => `/gerdquest/${s}/analytics/api-url`,
  /** Feedback: base URL of the public feedback endpoint (the game's VITE_FEEDBACK_URL). */
  feedbackApiUrl: (s: Stage) => `/gerdquest/${s}/feedback/api-url`,
  /** Commerce: base URL of the commerce API (library, runs, released pages). */
  commerceApiUrl: (s: Stage) => `/gerdquest/${s}/commerce/api-url`,
  /** Commerce: the private pack bucket, for `npm run pack:upload` (not for clients). */
  commercePackBucket: (s: Stage) => `/gerdquest/${s}/commerce/pack-bucket`,
  /** Commerce: the table name, for the upload and grant tools (not for clients). */
  commerceTable: (s: Stage) => `/gerdquest/${s}/commerce/table`,
  /** Studio: base URL of the studio API (creators' drafts and images). */
  studioApiUrl: (s: Stage) => `/gerdquest/${s}/studio/api-url`,
  /** Studio: base URL page images are served from (the game's VITE_ASSETS_URL). */
  studioAssetsUrl: (s: Stage) => `/gerdquest/${s}/studio/assets-url`,
  /** Studio: the images bucket, for `npm run studio:publish` to copy a campaign's pictures to another stage (not for clients). */
  studioAssetsBucket: (s: Stage) => `/gerdquest/${s}/studio/assets-bucket`,
  /** Studio: the private drafts bucket, for `npm run studio:publish` (not for clients). */
  studioDraftsBucket: (s: Stage) => `/gerdquest/${s}/studio/drafts-bucket`,
  /** Studio: the table name, for the owner's studio tools (not for clients). */
  studioTable: (s: Stage) => `/gerdquest/${s}/studio/table`,
  /** Site: the bucket the static site is uploaded to (for the FE deploy). */
  siteBucket: (s: Stage) => `/gerdquest/${s}/site/bucket`,
  /** Site: the CloudFront distribution in front of it (the FE deploy invalidates it). */
  siteDistributionId: (s: Stage) => `/gerdquest/${s}/site/distribution-id`,
  /** Site: the site's public address. */
  siteUrl: (s: Stage) => `/gerdquest/${s}/site/url`,
} as const;

/** EventBridge `source` per publishing service. */
export const sources = {
  identity: 'gerdquest.identity',
  saves: 'gerdquest.saves',
  commerce: 'gerdquest.commerce',
  studio: 'gerdquest.studio',
} as const;

/**
 * Events published on the shared bus. `detail-type` → `detail`. Consumers
 * subscribe with their own rules; a publisher never knows who listens.
 * AccountsMerged, CampaignOwnerSet, CampaignPromoted and CampaignPromotionResult are emitted; the others are planned, not yet emitted.
 */
export interface Events {
  /**
   * Identity → saves, commerce: two accounts became one. Move everything keyed
   * by `from` onto `to` without losing anything (union; where both hold the same
   * item, keep the one further along), then delete `from`'s copies. Idempotent:
   * a redelivered event finds nothing left under `from`.
   */
  AccountsMerged: { from: string; to: string; mergedAt: string };
  /** Identity → saves, commerce, discord: delete everything keyed by this user. */
  UserDeleted: { sub: string; deletedAt: string };
  /** Commerce → release: a campaign was bought, gifted or granted. */
  EntitlementGranted: { sub: string; campaignId: string; source: 'stripe' | 'gift' | 'promo' | 'free' };
  /**
   * Studio → analytics: a published campaign belongs to this account (`null`:
   * a built-in, the game's own), so its creator may see its numbers. Sent on
   * every publish, and again for each published draft when accounts merge.
   * Idempotent: the last one for a campaign wins.
   */
  CampaignOwnerSet: { campaignId: string; owner: string | null };
  /**
   * Studio (dev) → studio (prod): an admin sent a campaign published on dev on
   * to prod (dev and prod share one account, so dev's studio puts this on
   * prod's bus). Prod's studio fetches the pack from `packUrl` (a presigned
   * link, good for an hour) and its pictures from dev's image host, checks
   * them, and stores it as a draft ready to publish. Sent again, it replaces
   * the copy. `ownerEmail` finds the creator's account on prod (accounts
   * differ per stage).
   */
  CampaignPromoted: {
    from: Stage;
    to: Stage;
    draftId: string;
    campaignId: string;
    title: string;
    ownerEmail: string | null;
    by: string | null;
    rights: RightsConfirmation | null;
    packUrl: string;
    assetsUrl: string;
    at: string;
  };
  /**
   * Studio (prod) → studio (dev), on dev's bus: what prod did with a
   * CampaignPromoted. `draftId` is dev's draft and `sentAt` is the event's
   * `at`, so a result for an older send is ignored.
   */
  CampaignPromotionResult: {
    from: Stage;
    to: Stage;
    draftId: string;
    campaignId: string;
    sentAt: string;
    result: PromotionResult;
    reason: string | null;
    at: string;
  };
  /** Discord → saves (lookup only): a Discord account was linked to a user. */
  DiscordLinked: { sub: string; discordId: string };
}
