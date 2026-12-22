// Who owns each published campaign (ADR 0013), so a creator may see the
// numbers of their own. Told by the studio (CampaignOwnerSet); one partition,
// since published campaigns are few:
//
//   OWNERS   CAMPAIGN#<id>   owner (the creator's account id)
//
// The only account ids in this table, and only creators': the counters
// themselves stay anonymous. No ttl: a campaign is owned until it's announced
// with no owner (a built-in, or its creator deleted their account).
export const OWNERS_PK = 'OWNERS';
export const OWNER_SK_PREFIX = 'CAMPAIGN#';
