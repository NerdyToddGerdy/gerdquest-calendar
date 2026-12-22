# ADR 0013: Creators see their own campaigns' numbers

- Status: Accepted (2026-12-21)
- Owner's decision (2026-12-21): "Can there be a tab that changes the columns to a monitoring table? So the admin/creators can see stats of their stories to see what is playing better?"
- Builds on: ADR 0005 (service boundaries), ADR 0012 (studio admin; campaign totals)

## Context

Campaign totals (`GET /v1/admin/campaigns`, ADR 0012) are for admins only. The analytics service keeps anonymous daily counters by campaign id, and it doesn't know who wrote a campaign. The studio does, but ADR 0005 forbids reading another service's table and calling between services synchronously.

## Decision

**The studio tells analytics who owns each published campaign through an event, and analytics answers a creator with only their own campaigns' numbers.**

- **Event** `CampaignOwnerSet { campaignId, owner: sub | null }` (source `gerdquest.studio`, in `lib/shared/contracts.ts`). The studio publishes it when a publish is recorded (`POST /v1/drafts/{id}/published`, or `npm run studio:publish`), again for each published draft when accounts merge (`AccountsMerged`), and with `owner: null` when the creator deletes their account. Built-ins are announced with `owner: null`. The last event for a campaign wins.
- **Analytics** gets a consumer function (`handlers/owners.ts`, `PutItem` and `DeleteItem` only) that stores `OWNERS / CAMPAIGN#<id> → owner` in its own table, with no ttl. The totals function (read-only, `Query`) answers a new route, `GET /v1/creator/campaigns?days=N`, for anyone in the creators group (and so editors and admins). It reads the owners partition and returns totals only for the caller's campaigns.
- **Daily series:** both routes add `daily` per campaign (pages played each day, oldest first) for the Monitoring view's trend line. The totals function reads each day separately already, so this costs nothing more.
- **Backfill:** `npm run studio:owners -- --stage <dev|prod> [--apply]`, run once per stage after the deploy. It records `published` on drafts that are already in the catalog and announces their owners.

## Consequences

- **Privacy:** the analytics table now holds account ids, but only creators', one per published campaign. The counters stay anonymous: they are runs and pages, never players. A creator's id leaves the table when they delete their account.
- **Consistency:** ownership is eventually consistent (seconds). A campaign published moments ago may show no numbers to its creator yet, and it has none to show anyway.
- **Cost:** about $0. There is one small event per publish, and the owners partition holds one item per published campaign.
- **Risk:** a creator can see only the counts the studio says are theirs. Admins still see everything.
