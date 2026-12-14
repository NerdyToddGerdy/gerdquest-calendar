# ADR 0009: Error tracking, logs and alerts

- Status: Proposed (drafted 2026-12-14, for the owner's review)
- Covers: #35 (error tracking and logs), with input from #36 (availability and recovery)
- Constraints: ADR 0004's cost guardrails (as close to $0 as possible); `docs/PRINCIPLES.md` and the privacy page (no third-party tracking, nothing that identifies a player)

## Context

What exists today:

- **Browser:** nothing is reported. Failures go to `console.warn` (`warn()` in `src/App.tsx`), and there's no React error boundary, so a render error blanks the page. We only find out when a player uses the feedback form.
- **Lambdas:** every function is a `ServiceFunction` (`infra/cdk/lib/shared/service-function.ts`). Each gets its own log group, kept 7 days, in Lambda's JSON log format. That's good. But nobody reads the logs unless something is already known to be wrong, and there are no alarms on them.
- **APIs:** each service's HTTP API is throttled (`service-api.ts`, 20 a second, bursts of 40), and there are no alarms on 5xx responses or throttling.
- **Alerts:** the only alert is the monthly AWS budget email (`platform-stack.ts`).
- **Uptime:** nothing checks that calendar.nerdygerdy.net or the APIs answer.

What we need: to know within a day when players hit errors, what broke and in which version, without collecting anything about the player, and for about $0.

## Options considered

### Browser errors

| Option | Cost | Privacy | Verdict |
|---|---|---|---|
| **Sentry** (or Highlight, Bugsnag) | Free tier about 5k errors a month, then paid | A third party receives page URLs, user agents and IPs; it needs scrubbing, a privacy-page change and a processor in the terms | Rejected: a third-party tracker against the privacy promise, for a small project |
| **CloudWatch RUM** | About $1 per 100k events; session-based | Collects sessions, page views and user agents by default; heavy script (+40 kB) | Rejected: more than we need, and it breaks the play page's load budget |
| **Our own errors endpoint** | Pennies: a Lambda and a DynamoDB counter, like analytics | We choose every field; nothing identifying | **Chosen** |

### Backend errors and alerts

| Option | Cost | Verdict |
|---|---|---|
| **CloudWatch alarms** on Lambda `Errors` and `Throttles`, API 5xx, and DynamoDB throttles, sent to one SNS topic that emails the owner | First 10 alarms are free, then $0.10 each a month; SNS email is free up to 1,000 a month | **Chosen**, kept to about 10 alarms per stage |
| A metric filter on `"level":"ERROR"` in the JSON logs | Free tier covers it | **Chosen** for handled errors that still return 200 |
| Discord or Slack alerts | Free, but needs a webhook secret and a Lambda | Later, with the Discord bot (#1) |
| X-Ray tracing | Small, but more moving parts | Rejected for now: the services are single Lambdas, so logs are enough |

### Uptime

| Option | Cost | Verdict |
|---|---|---|
| CloudWatch Synthetics canary | About $0.0012 a run, so roughly $0.90 a month hourly per stage | Rejected: not worth it at this size |
| **A scheduled GitHub Actions workflow** that fetches the site and each API's health route every hour | Free (public repo) | **Chosen**: on failure it opens an issue, or comments on the open one, which emails the owner |

## Decision

1. **An `errors` route on the analytics service** (`POST /v1/errors`, ADR 0005: it owns anonymous counts already):
   - **The browser sends only:**
     - the app version;
     - the page (`play`, `create` or `landing`);
     - the error's name;
     - a fingerprint: a short hash of the message plus the top stack frame, file and line, with query strings and the origin stripped.
   - **Never sent:** the message's free text, the user agent, the URL, campaign text, notes, ids or anything typed.
   - **Stored as a daily counter**, `error#<version>#<page>#<fingerprint>`, beside the analytics counters with the same TTL. The first time a fingerprint appears, its scrubbed top frame (file and line) is stored too, so it can be found.
   - **Sent from:** `window.onerror`, `unhandledrejection`, a new **React error boundary** around the play and create pages (which also shows "Something went wrong, your saves are safe" with a reload button, instead of a blank page), and the existing `warn()` calls.
   - **Limits:** off when analytics is off (Do Not Track, Global Privacy Control, "Don't count my play"), at most 5 reports a page load, the same fingerprint only once, and fire-and-forget like `track()`.
   - **Source maps:** built in CI but not deployed, and kept as a workflow artifact for 90 days. The admin viewer maps a file and line back to source with them.
2. **An Errors tab in the admin viewer** (`tools/analytics-tui`): counts by fingerprint and version for the chosen days, newest version first, from the same report script.
3. **Alarms per stage**, in a small `monitoring` stack:
   - Lambda errors on any function;
   - Lambda throttles;
   - API 5xx above 1% over 15 minutes;
   - DynamoDB throttled requests;
   - the `"level":"ERROR"` metric filter;
   - a spike in browser errors (more than 20 reports in an hour).

   On prod, they go to one SNS topic that emails the owner, the same address as the budget alarm. On dev, they're quieter: the same alarms, with no email.
4. **Uptime workflow** (`.github/workflows/uptime.yml`, hourly):
   - fetches `https://calendar.nerdygerdy.net/play/` and each prod API's health route (saves, identity, commerce and studio have one; analytics and feedback get one);
   - on failure, opens or updates one issue labelled `outage`;
   - closes it when everything is back.
5. **Logging rules** (written into `docs/PRINCIPLES.md`):
   - no emails, tokens, note text or save contents in logs;
   - Lambdas log JSON with `level`, a `requestId` (API Gateway's request id, passed back to the browser in an `x-request-id` header so a feedback report can quote it) and an error `code`;
   - retention stays at 7 days.
6. **The privacy page:** the "Anonymous counts" section gains one sentence saying that the game also counts errors, with the version and where in the code they happened, and nothing about the player. No third party is added.

## Consequences

- We hear about broken releases the same day, from both the browser and the backend, and can match an error to a version.
- **Cost:**
  - a few cents a month for the errors route and its counters;
  - the alarms stay inside the free 10 per stage at first, then $0.10 each;
  - SNS email and the GitHub uptime check are free.
- **Load budget:** the error hook and the boundary add about 1 kB to the play page. That's within the current budget, but it should be checked when it's built.
- Errors from players who've turned counting off are never seen. That's accepted as part of the privacy promise.
- Rejected for now and worth revisiting: Sentry if error volume grows past what a counter can explain, and Discord alerts once the bot exists.

## Follow-up issues (to open on approval)

1. Errors route, browser hook and error boundary (frontend and analytics service).
2. Errors tab in the admin viewer, and source-map artifacts in CI.
3. Monitoring stack: alarms and SNS email per stage.
4. Uptime workflow, and health routes for analytics and feedback.
5. Logging rules in PRINCIPLES.md, a `requestId` in every Lambda response, and the privacy page sentence.
