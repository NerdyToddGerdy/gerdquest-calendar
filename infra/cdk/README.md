# GerdQuest backend infrastructure (AWS CDK)

The backend from ADR 0004, split into services per ADR 0005
(`docs/adr/0005-service-boundaries.md`). Only the `dev` stage is deployed,
by GitHub Actions after a merge (see *Deploying*). CI typechecks, tests and synthesizes it, with no
AWS credentials.

This is its own npm package with its own lockfile, so installing the game
doesn't pull in `aws-cdk-lib`.

```sh
cd infra/cdk
npm ci
npm test            # guardrail, boundary and handler tests
# handler tests against DynamoDB Local (skipped without the endpoint):
docker run --rm -p 8000:8000 amazon/dynamodb-local -jar DynamoDBLocal.jar -inMemory
DYNAMODB_ENDPOINT=http://localhost:8000 npm test
npm run synth       # dev stage  → cdk.out/
npm run synth:prod  # prod stage
```

## Layout

```
bin/app.ts                  entry point (cdk.json runs it with tsx)
lib/app.ts                  builds every stack for one stage
lib/shared/                 the only code services share
  config.ts                 stage, origins, callback URLs, budget
  contracts.ts              SSM parameter names and event shapes between services
  service-function.ts       the one Lambda construct (arm64, Node 24, 7-day logs, no VPC)
  service-api.ts            the one HTTP API construct (JWT authorizer, CORS, throttle)
lib/platform/               budget alarm and event bus
lib/services/identity/      Cognito user pool, hosted sign-in, web client
lib/services/saves/         saves table, API, handler and repository (the only key builder)
test/                       guardrails, boundaries, per-service tests
```

To add a service, create `lib/services/<name>/` with a stack and handlers.
Build its Lambdas with `ServiceFunction` and its API with `ServiceApi`, give it
its own table, and publish anything others need through SSM (`contracts.ts`),
never through stack exports. Then add it in `lib/app.ts`. The boundary tests
fail if it imports another service.

## Stacks (per stage: `dev`, `prod`)

| Stack | Contains |
|---|---|
| `gerdquest-<stage>-platform` | Monthly cost budget alerting at $1, $5 and $10 (actual spend) to the contact address; EventBridge bus |
| `gerdquest-<stage>-identity` | Cognito user pool (Lite plan, email sign-in, length-only password policy, email-only recovery), hosted sign-in domain, public PKCE web client, Google when configured (and then the narrow `gerdquest-<stage>-google-secret` role, the pre sign-up linking trigger, and the account API `POST /v1/account/link`, URL in SSM `/gerdquest/<stage>/identity/api-url`) |
| `gerdquest-<stage>-deploy` | GitHub OIDC provider and the `gerdquest-<stage>-github-deploy` role: only this repo's `<stage>` GitHub environment can assume it, and it can only assume the CDK bootstrap roles |
| `gerdquest-<stage>-analytics` | Anonymous daily counters (#21): `gerdquest-<stage>-analytics` table (pk `DAY#<date>`, sk `<event>#<dimension>`, atomic count, 400-day ttl, no PITR; retained in prod), one 128 MB write-only Lambda, its own public HTTP API with `POST /v1/events` (throttled 5 rps, POST-only CORS for the site origins). Stores no IP, user agent or id; URL in SSM `/gerdquest/<stage>/analytics/api-url` |
| `gerdquest-<stage>-feedback` | Settings → Feedback: `gerdquest-<stage>-feedback` table (pk `MSG#<date>`, sk `<time>#<nonce>`, plus a `CAP#<date>` daily counter; 90-day ttl, no PITR so no copy outlives it; retained in prod), one 128 MB write-only Lambda, its own public HTTP API with `POST /v1/feedback` (throttled 1 rps / burst 5, site origins only, 200 messages a day in total, honeypot and fill-time bot checks). Stores no IP, user agent or account id; an email only if the player included one. URL in SSM `/gerdquest/<stage>/feedback/api-url` |
| `gerdquest-<stage>-studio` | Campaign studio (ADR 0007): `gerdquest-<stage>-studio` table (drafts' status and revision, uploaded image hashes; retained in prod), a private drafts bucket (`drafts/<id>.json`), a private assets bucket (`img/<sha256>.webp`) read only by a CloudFront distribution (origin access control, PriceClass_100), one 512 MB Lambda, HTTP API with JWT routes for `creators`/`owners` (`/v1/drafts…`, `/v1/images/{hash}`, `/v1/me`) and a public `/v1/health`, throttled 5 rps; an `AccountsMerged` subscriber. URLs in SSM `/gerdquest/<stage>/studio/api-url` and `/assets-url` |
| `gerdquest-<stage>-site` | The static site (ADR 0008) at `calendar.nerdygerdy.net` (prod) or `dev.calendar.nerdygerdy.net` (dev; `X-Robots-Tag: noindex` and a robots.txt that blocks everything). A free DNS-checked ACM certificate, a private bucket read only by a CloudFront distribution (origin access control, PriceClass_100, HTTP/2 and 3, TLS 1.2+), a viewer-request CloudFront Function serving folder addresses from their `index.html`, a response headers policy (HSTS, nosniff, `SAMEORIGIN`, strict-origin referrer), the site's A/AAAA alias records in the existing `nerdygerdy.net` zone (nothing else in that zone), and the `gerdquest-<stage>-site-deploy` role (prod: only the `github-pages` environment; dev: only the `dev` environment; upload to this bucket and invalidate this distribution). SSM `/gerdquest/<stage>/site/{bucket,distribution-id,url}` |
| `gerdquest-<stage>-saves` | `gerdquest-<stage>-saves` table (pk/sk, on-demand, ttl; PITR and deletion protection in prod), one Lambda, HTTP API with JWT-protected `/v1/…` routes and a public `/v1/health` |

Prod keeps tables and the user pool if a stack is deleted. Dev deletes them,
so tearing dev down returns it to $0.

### Turning analytics on

1. Deploy the stack: dev deploys on its own after the PR merges into `dev`; *BE deploy · prod (AWS)* starts when the release PR merges `dev` into `main`, and waits for the owner's approval.
2. Read the URL: `aws ssm get-parameter --name /gerdquest/prod/analytics/api-url --profile gerdquest-dev` (also in the deploy output of the stack's SSM parameter).
3. Set `VITE_ANALYTICS_URL=<that URL>` in `.env.production` in a follow-up PR. Until then the game sends nothing. Dev builds never send, so there is nothing to set in `.env.development`.
4. Read the counts: `npm run analytics -- --days 30 --stage prod` from the repo root (needs `npm ci` in `infra/cdk` and an SSO login for `gerdquest-dev`). It only reads; there is no public dashboard.

Cost: free tier covers it (Lambda 1M requests, DynamoDB on-demand pennies). A few thousand events a day is well under $0.10 a month. The 5 rps throttle caps abuse and the $1/$5/$10 budget alarm watches the rest.

### Turning the feedback form on

1. Deploy as above (dev on merge into `dev`, prod after the release PR and approval).
2. Read the URL from the deploy run's summary ("API URLs"), or `aws ssm get-parameter --name /gerdquest/<stage>/feedback/api-url --profile gerdquest-dev`.
3. Set `VITE_FEEDBACK_URL=<that URL>` in `.env.development` (dev URL) and `.env.production` (prod URL) in a follow-up PR. Until then the form shows with sending turned off (feedback never falls back to email).
4. Read messages: `npm run feedback -- --days 30 --stage prod` from the repo root (`--kind problem` for one kind, `--json` for JSON), or the Feedback tab of `npm run admin:tui` (press 6; k cycles the kind, s switches dev/prod, arrow keys show each full message). It only reads. Each message says whether the player included an email and whether it is OK to reach out. Never share messages or emails outside the project: the privacy page promises it.

Abuse: API Gateway throttles the whole API at 1 rps (burst 5); bodies over 4 KB or off-schema are refused; the hidden field and a 3-second minimum fill time drop bots silently; and after 200 messages in a UTC day the form answers 429 until midnight UTC, so a flood can block feedback for a day but can't run up a bill. The report flags days that hit the cap.

### The campaign studio

1. Deploy as above. The identity stack gains the `creators` and `owners` groups and the creator page's sign-in address (`/create/`).
2. Read the URLs from the deploy run's summary or SSM: `/gerdquest/<stage>/studio/api-url` (the creator page's `VITE_STUDIO_API_URL`) and `/gerdquest/<stage>/studio/assets-url` (the game's `VITE_ASSETS_URL`, where page images come from). Set them in `.env.development` / `.env.production` in a follow-up PR.
3. Invite: the person signs in to the game once, then `npm run studio:invite -- <email> [--stage prod]`. Add `--owner` for a reviewer (yourself first), `--remove` to take it away. It takes effect at their next sign-in.
   - See who has access: `npm run studio:users [-- --stage prod]` lists everyone in either group, with their drafts (`--json` for JSON).
   - Or use the **Creators tab** of the admin viewer, `npm run admin:tui` (press 7). It lists the same people. `a` invites an email as a creator, `c` and `o` switch the highlighted person's creator and owner roles, and `x` removes both. On prod, press the key a second time within 10 seconds to confirm. Each change runs `studio:invite`.
4. Review: a creator submits a draft with no problems; an owner approves it or sends it back with a note (creator page). Any save afterwards puts it back to draft.
5. Publish: `npm run studio:publish -- <draftId> [--free] [--stage prod]` checks the approved draft exactly as the app would and publishes it like `pack:upload` (same "keeps every page in place" check for updates). Then `pack:grant` as usual for a paid one.

Images are public once uploaded (anyone with the hash URL can load them), so creators should upload only what may be shown. They are never deleted by the API: a published campaign may show them.

Cost: the table, buckets and Lambda are pennies at most; CloudFront is pay per request and inside its always-free allowance (1 TB, 10 M requests a month) for this use. No fixed monthly cost; the guardrail test allows CloudFront only for this image host.

### The site's own address (calendar.nerdygerdy.net, dev.calendar.nerdygerdy.net)

Dev first: merging into `dev` deploys `gerdquest-dev-site`. Set its outputs on the `dev` environment (`gh variable set SITE_DEPLOY_ROLE_ARN --env dev --body …`, likewise `SITE_BUCKET` and `SITE_DISTRIBUTION_ID`), then run **FE deploy · dev** by hand; from then on every merge into `dev` uploads the dev build (dev backend, kept out of search engines) to https://dev.calendar.nerdygerdy.net/.

Then prod:

1. Deploy prod as above (the release PR). The site stack creates the certificate (CloudFormation waits for its DNS check, a few minutes), the distribution and the `calendar` record.
2. Give the FE deploy the stack's outputs, as variables of the repository's `github-pages` environment: `SITE_DEPLOY_ROLE_ARN`, `SITE_BUCKET`, `SITE_DISTRIBUTION_ID` (Settings → Environments → github-pages, or `gh variable set NAME --env github-pages --body VALUE`). Then run **FE deploy · prod** by hand (Actions → Run workflow); every push to `main` uploads from then on.
3. Check https://calendar.nerdygerdy.net/ (game, studio, sign-in with email and Google).
4. Turn on the old address's notice: in `pages.yml`, set `moved_to: https://calendar.nerdygerdy.net/play/` (a PR; done in 0.59.1). Players there are offered to carry their campaigns over.
5. Months later, drop the old address from `webOrigins` and the sign-in URLs (`lib/shared/config.ts`), and retire the GitHub Pages deploy.

Cost: the certificate is free; CloudFront is inside its always-free allowance at this size; the bucket is cents. The Route 53 zone is the one `nerdygerdy.net` already has.

### Watching costs

`npm run costs` from the repo root (an SSO login for `gerdquest-dev`) prints the account's AWS spend:
- this month so far, AWS's forecast, and the $10 budget;
- last month;
- spend by service, and by stage.

The Costs tab of `npm run admin:tui` shows the same thing (press 5, and f to fetch now).

- **Cost of watching:** Cost Explorer bills $0.01 a request and a fetch makes two, so results are cached for 6 hours (`--fresh` skips the cache). AWS refreshes its own cost data only a few times a day.
- **Dev and prod share the account.** Every stack carries a `stage` tag. To split spend by it, activate `stage` once in Billing → Cost allocation tags. It's free, and it covers costs from activation on, not before.
- **Permissions:** the sign-in needs `ce:GetCostAndUsage`, `ce:GetCostForecast` and `budgets:ViewBudget`.

## Context options

| Option | Default | Meaning |
|---|---|---|
| `stage` | `dev` | `dev` or `prod` |
| `authDomainPrefix` | `gerdquest-<stage>` | Cognito hosted-login prefix (must be unique in the region) |
| `budgetEmail` | the site's contact address | Who receives budget alerts |
| `googleClientId` | none | Turns on "Continue with Google" (the secret is set separately by the workflow) |
| `githubRepo` | `NerdyToddGerdy/gerdquest-calendar` | Repository whose `<stage>` environment may deploy |
| `githubSubjectRepo` | `NerdyToddGerdy@20600559/gerdquest-calendar@1468843679` | That repository as GitHub's OIDC `sub` claim names it (immutable ids) |
| `githubOidcProviderArn` | none | Use the account's existing GitHub OIDC provider instead of creating one |
| `sharedAccount` | `true` | Dev and prod share one account: only dev creates the budget and the OIDC provider |

Example: `npx cdk synth -c stage=prod -c googleClientId=123.apps.googleusercontent.com`.

## Deploying

`dev` runs in the owner's main AWS account (`us-east-1`, profile
`gerdquest-dev`), next to unrelated stacks. That's a deliberate choice over
ADR 0004's separate dev account, so: the budget alarm covers the whole
account, and tearing dev down (`npx cdk destroy --all`) removes only the
`gerdquest-dev-*` stacks.

`prod` runs in the same account (`-c stage=prod`), with its own user pool,
sign-in domain, table and API, all kept if a stack is deleted. In the shared
account the account-wide pieces belong to dev: dev's budget watches the whole
account and dev's deploy stack made the GitHub OIDC provider, so prod creates
neither (`sharedAccount`, on by default). The live site's build reads prod's
public values from `.env.production`.

Deploys run from GitHub, never with stored keys:
feature PRs merge into the `dev` branch, and a release PR merges `dev` into
`main` (ADR 0006). `.github/workflows/deploy-dev.yml` runs after a merge to `dev` that touches
`infra/cdk/` or `packages/api-types/` (or by hand from the Actions tab). A version
bump alone (`infra/cdk/package-lock.json`, `packages/api-types/package.json`) doesn't count. It
tests, then (with no approval step: merging the PR is the approval) assumes `gerdquest-dev-github-deploy` through GitHub OIDC (one-hour
credentials) and runs `cdk deploy --all`. The run's summary lists each
stack's public `ApiUrl`, for `.env.development`.

The `dev` GitHub environment holds:
- deployment branches: `dev` only; no required reviewer;
- variable `AWS_DEPLOY_ROLE_ARN`: the role's ARN (not a secret);
- variable `GOOGLE_CLIENT_ID` (optional, public) and environment secret
  `GOOGLE_CLIENT_SECRET`: turn on Google sign-in (see "Google sign-in").

The role can only assume the CDK bootstrap roles, but those deploy with the
bootstrap's CloudFormation execution role, which is an administrator by
default. So for dev, the PR merge is what stands between a change and the
account: only the owner merges into `dev`, only with green CI, and the
`dev`-only branch policy keeps any other branch out.

Prod: `.github/workflows/deploy-prod.yml` starts on its own when a release PR
merges `dev` into `main` with a backend change (the same paths as dev), or by
hand (Actions → BE deploy · prod (AWS) → Run workflow, on `main`). It tests, waits in the `prod` environment for
the owner's approval, then deploys every `gerdquest-prod-*` stack with the
`gerdquest-prod-github-deploy` role. Check the change on dev before approving;
reject the run to skip prod.

A local deploy (`npx cdk deploy --all --profile gerdquest-dev`, plus
`-c stage=prod` for prod) still works, and is needed once per stage to create
its deploy stack.

First-time setup, for a new account:

1. Create the dev account with root MFA, and a CLI profile for it.
2. `npx cdk bootstrap aws://<account>/<region>` once per account and region.
   Bootstrapping creates an S3 bucket and an ECR repository. Both are free
   while (nearly) empty.
3. `npx cdk deploy --all` deploys in order: platform, identity, then saves.
   Budget alerts email the address directly; there is nothing to confirm.
4. Google sign-in (optional): see "Google sign-in" below.

## Google sign-in

Optional, and off until you do these steps once per stage. The player-facing
side needs nothing: the game sends players to Cognito's hosted page, which
shows "Continue with Google" by itself once Google is on the app client.

**How the secret stays safe.** Google's client secret is never in the repo,
a CloudFormation template, an SSM parameter or a `cdk` context value. The
stack creates the Google provider with a placeholder secret
(`set-by-workflow`), and the deploy workflow then writes the real secret
straight into Cognito (`aws cognito-idp update-identity-provider`) from a
GitHub *environment secret*. It does that with its own narrow role,
`gerdquest-<stage>-google-secret` (made by the identity stack): only that
stage's GitHub environment can assume it (OIDC), and it may only call
`cognito-idp:UpdateIdentityProvider` on that stage's user pool. The deploy
role itself gets no Cognito rights. Because the workflow runs the update after
every `cdk deploy`, a deploy that touches the provider can never leave the
placeholder in place.

Steps (do dev first, then prod):

1. **Google Cloud console** (console.cloud.google.com): create or pick a
   project, then APIs & Services → OAuth consent screen (Google Auth
   Platform → Branding).
   - App name: GerdQuest Calendar; support email: the site's contact address.
   - Application home page: `https://nerdytoddgerdy.github.io/gerdquest-calendar/`
   - Privacy policy link: `https://nerdytoddgerdy.github.io/gerdquest-calendar/privacy.html`
     (it already explains Google sign-in); terms: `.../terms.html`.
   - Authorized domains: `nerdytoddgerdy.github.io` and `amazoncognito.com`.
   - Scopes: only `openid`, `email` and `profile` (non-sensitive, so no
     Google review). Audience: External. Publish the app ("In production");
     in "Testing" only listed test users can sign in.
2. Google Auth Platform → Clients → Create client → type **Web application**.
   - Authorized JavaScript origins: leave empty (Cognito does the redirect).
   - Authorized redirect URIs (exact, one per stage you use; use a separate
     OAuth client per stage so a stage can be rotated alone):
     - dev: `https://gerdquest-dev.auth.us-east-1.amazoncognito.com/oauth2/idpresponse`
     - prod: `https://gerdquest-prod.auth.us-east-1.amazoncognito.com/oauth2/idpresponse`
   - Copy the client ID (`...apps.googleusercontent.com`) and the client
     secret (`GOCSPX-...`). The secret is shown in the console; keep it only in
     the next step.
3. **GitHub** → repository Settings → Environments → `dev` (and `prod`):
   - Variables → add `GOOGLE_CLIENT_ID` = the client ID (public).
   - Secrets → add **environment secret** `GOOGLE_CLIENT_SECRET` = the client
     secret. Use an environment secret, not a repository secret, so only
     jobs in that environment (`dev`-only for dev, `main`-only and approved for prod) can read it.
4. Deploy: dev runs on its next backend merge into `dev`, or Actions → BE
   deploy · dev (AWS) → Run workflow on `dev`. Check dev's sign-in page for the
   "Continue with Google" button and try signing in. Then Actions → BE deploy ·
   prod (AWS) → Run workflow and approve it.
5. To rotate the secret: make a new secret in Google, replace the GitHub
   environment secret, and re-run the deploy workflow. To turn Google off,
   delete the `GOOGLE_CLIENT_ID` variable and redeploy (the provider is
   removed; delete the GitHub secret too).

**Linking Google and email accounts** (ADR 0004):
- Google's first sign-in joins the email account with the same (Google-verified) address, automatically.
- For accounts that already exist apart, Settings shows **Link Google** once the game has the account API's URL. After the first deploy with Google on:
  1. Copy the identity stack's `ApiUrl` output (or SSM `/gerdquest/<stage>/identity/api-url`).
  2. Put it in `.env.development` (dev) or `.env.production` (prod) as `VITE_IDENTITY_API_URL`. It's public, like the other URLs there.
- The merge runs as an `AccountsMerged` event. What still fails after a day of retries waits in the saves and commerce `OnAccountsMerged` dead-letter queues, and nothing is lost: the data stays under the old account's key until a retry moves it.

If `GOOGLE_CLIENT_ID` is set but the secret is missing, the workflow fails at
the "Set the Google client secret" step with a clear message; Google sign-in
then keeps the placeholder and rejects sign-ins until you fix it. Email
sign-in is unaffected. (A local `cdk deploy -c googleClientId=...` leaves the
placeholder in place, so Google sign-in only works after a workflow run.)

## Secrets: what may go where

Nothing that can be charged or misused may be visible: not in the repo, the
built site, a template, a log or a PR. CI enforces it: gitleaks scans the
repository and its history, `npm run scan:secrets` scans the built site, the
build refuses any `VITE_*` variable named like a credential (those ship to
every player), and a guardrail test scans every synthesized template (also with Google on, where the secret is only a placeholder).

| Value | Where it lives |
|---|---|
| Google client **ID**, user pool ID, web client ID, API URL | Public by design: config, SSM `String`, the game's code |
| Google client **secret** | GitHub *environment* secret `GOOGLE_CLIENT_SECRET`, written into Cognito by the deploy workflow's narrow role; never in a template, SSM, `-c` context, code or a `VITE_*` variable |
| AWS credentials | Never stored: SSO locally; the GitHub OIDC role (`gerdquest-dev-deploy` stack) in Actions |
| Deploy role ARN, Google client ID | `dev` / `prod` GitHub environment *variables* (public values) |
| Future Stripe / Discord secrets | GitHub environment secrets or SSM, read by the Lambda at run time; never in the bundle |
