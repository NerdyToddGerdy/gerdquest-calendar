# ADR 0010: Operating at our size: security, rate limits, caching, scaling and recovery

- Status: Proposed (drafted 2026-12-14, for the owner's review)
- Covers: #31 (security and row-level access), #32 (rate limiting), #33 (caching and CDN), #34 (load balancing and scaling), #36 (availability and recovery)
- Builds on: ADR 0004 (backend platform), ADR 0005 (service boundaries), ADR 0008 (site address), ADR 0009 (error tracking)

## Context

These five evaluation issues were opened before the backend existed. The backend is now live on dev and prod (saves, identity, commerce, analytics, feedback, studio and site), so most of their questions are already answered in code. This ADR records the answers and where they live, names the gaps, and proposes small follow-ups. It doesn't change the architecture.

## Security and row-level access (#31)

**As built:**
- **Per-user isolation by construction.** The saves API takes the user from the verified JWT's `sub`, never from the path, query or body. The repository puts the `sub` in every key (`infra/cdk/lib/services/saves/handlers/api.ts`). DynamoDB has no row-level security, and the key design is the equivalent: one user can't name another's items.
- **Auth:** Cognito with PKCE in the browser, and Google as an option. Studio roles use the Cognito groups `creators` and `owners`. Paid entitlements are written only by the server (ADR 0004).
- **Least privilege:** each service owns its table and grants its Lambdas only that table (ADR 0005). Deploys use keyless GitHub OIDC roles scoped to an environment, and prod needs the owner's approval (ADR 0006).
- **Secrets:** none in the repo, bundle or templates. CI's `secrets` job and the build's VITE_* name guard enforce it.
- **Studio uploads:** images are stored as WebP under content-hash keys (`img/<sha256>.webp`) and served from a separate asset host, so an upload can't overwrite anything else.

**Gaps to follow up:**
1. A short **threat-model note** in `docs/` (what an attacker could try against each API, and what stops it).
2. **Dependency audit:** add `npm audit --omit=dev --audit-level=high` to CI as a non-blocking report.

## Rate limiting (#32)

**As built:** every service's HTTP API has a stage throttle (`service-api.ts`: 20 requests a second and bursts of 40 by default; studio 5/20, analytics 5/10, identity 2/5, feedback 1/5). The feedback service also caps the body size and rejects floods early. Cognito has its own sign-in limits.

**Decision:** that's enough for now. API Gateway HTTP APIs have no per-client throttle and paid WAF rules are banned (ADR 0004), so per-user limits, if ever needed, would be a DynamoDB counter in the handler, like analytics. ADR 0009's alarms on throttles and 5xx tell us if the stage throttle is ever hit.

## Caching and CDN (#33)

**As built:**
- **The site:** CloudFront in front of S3 (ADR 0008), `PriceClass_100`, `CachingOptimized`. The FE deploy sets each file's `Cache-Control`: hashed assets are `max-age=31536000, immutable`, and HTML and the service worker are `max-age=0, must-revalidate`. So a release shows at once and assets are cached forever. The old GitHub Pages address is behind GitHub's CDN.
- **Studio images:** their own CloudFront distribution, immutable content-hashed keys, cached a year.
- **Offline:** the game's service worker (`registerOffline`) caches the app shell and campaign packs, so the game works without a connection.
- **APIs:** not cached. They're per-user or write-only, and CloudFront for the API is banned on cost (ADR 0004).

**Decision:** no change.

## Load balancing and scaling (#34)

**As built:** there are no servers to balance. Lambda scales per request, DynamoDB is on-demand, and S3 and CloudFront scale on their own. The account's default Lambda concurrency (1,000) is far above any expected load, and the API throttles cap what a flood can cost.

**Decision:** no change. Revisit only if the Discord bot (#1) needs an always-on gateway, which ADR 0004 already flags as a hard ban unless it's solved serverlessly.

## Availability and recovery (#36)

**As built:**
- **The game works offline first.** Saves live on the device, and cloud saves are optional sync. A backend outage stops sign-in, sync and the studio, but not play.
- **Data safety on prod:** point-in-time recovery (35 days) on the saves, identity, commerce and studio tables. Analytics and feedback have PITR off on purpose: they're counters and messages with a TTL. Prod tables also have deletion protection and `RETAIN` on stack deletion (`service-table.ts`, `naming.ts`), and so do the site and studio buckets.
- **Players' own backups:** export and import of save codes, with a reminder (`BackupNotice`), and moving campaigns between addresses (ADR 0008).
- **Rollback:** every release is a merge commit on `main`, so rolling back means reverting it, which redeploys the previous site and stacks. The site's previous assets stay in S3 (immutable names).
- **Region:** a single region (us-east-1). A regional outage takes down sync and the studio, but not play.

**Decisions:**
1. **No multi-region.** The cost and complexity aren't worth it for a game that plays offline. Accepted risk: a rare regional outage pauses sync.
2. **Recovery drill, once.** Restore the prod saves table to a point in time into a scratch table, check that it reads, then delete it. Write down the steps in `infra/cdk/README.md`. This is follow-up 3.
3. **Monitoring** as in ADR 0009: the uptime check is already shipping, and the alarms are proposed.

## Follow-up issues (to open on approval)

1. Threat-model note for the APIs (#31).
2. Non-blocking `npm audit` report in CI (#31).
3. A point-in-time-recovery drill for the saves table, with the runbook in `infra/cdk/README.md` (#36).

When this is approved, #31, #32, #33, #34 and #36 can close, with these follow-ups in their place.
