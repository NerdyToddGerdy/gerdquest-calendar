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
| `gerdquest-<stage>-identity` | Cognito user pool (Lite plan, email sign-in, length-only password policy, email-only recovery), hosted sign-in domain, public PKCE web client, Google when configured |
| `gerdquest-<stage>-deploy` | GitHub OIDC provider and the `gerdquest-<stage>-github-deploy` role: only this repo's `<stage>` GitHub environment can assume it, and it can only assume the CDK bootstrap roles |
| `gerdquest-<stage>-analytics` | Anonymous daily counters (#21): `gerdquest-<stage>-analytics` table (pk `DAY#<date>`, sk `<event>#<dimension>`, atomic count, 400-day ttl, no PITR; retained in prod), one 128 MB write-only Lambda, its own public HTTP API with `POST /v1/events` (throttled 5 rps, POST-only CORS for the site origins). Stores no IP, user agent or id; URL in SSM `/gerdquest/<stage>/analytics/api-url` |
| `gerdquest-<stage>-saves` | `gerdquest-<stage>-saves` table (pk/sk, on-demand, ttl; PITR and deletion protection in prod), one Lambda, HTTP API with JWT-protected `/v1/…` routes and a public `/v1/health` |

Prod keeps tables and the user pool if a stack is deleted. Dev deletes them,
so tearing dev down returns it to $0.

### Turning analytics on

1. Deploy the stack: dev deploys on its own after merge, then *Deploy prod backend* starts and waits for the owner's approval.
2. Read the URL: `aws ssm get-parameter --name /gerdquest/prod/analytics/api-url --profile gerdquest-dev` (also in the deploy output of the stack's SSM parameter).
3. Set `VITE_ANALYTICS_URL=<that URL>` in `.env.production` in a follow-up PR. Until then the game sends nothing. Dev builds never send, so there is nothing to set in `.env.development`.
4. Read the counts: `npm run analytics -- --days 30 --stage prod` from the repo root (needs `npm ci` in `infra/cdk` and an SSO login for `gerdquest-dev`). It only reads; there is no public dashboard.

Cost: free tier covers it (Lambda 1M requests, DynamoDB on-demand pennies). A few thousand events a day is well under $0.10 a month. The 5 rps throttle caps abuse and the $1/$5/$10 budget alarm watches the rest.

## Context options

| Option | Default | Meaning |
|---|---|---|
| `stage` | `dev` | `dev` or `prod` |
| `authDomainPrefix` | `gerdquest-<stage>` | Cognito hosted-login prefix (must be unique in the region) |
| `budgetEmail` | the site's contact address | Who receives budget alerts |
| `googleClientId` | none | Turns on "Continue with Google" |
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
`.github/workflows/deploy-dev.yml` runs after a merge to `main` that touches
`infra/cdk/` or `packages/api-types/` (or by hand from the Actions tab). A version
bump alone (`infra/cdk/package-lock.json`, `packages/api-types/package.json`) doesn't count. It
tests, then (with no approval step: merging the PR is the approval) assumes `gerdquest-dev-github-deploy` through GitHub OIDC (one-hour
credentials) and runs `cdk deploy --all`.

The `dev` GitHub environment holds:
- deployment branches: `main` only; no required reviewer;
- variable `AWS_DEPLOY_ROLE_ARN`: the role's ARN (not a secret);
- variable `GOOGLE_CLIENT_ID` (optional, public): turns on Google sign-in.

The role can only assume the CDK bootstrap roles, but those deploy with the
bootstrap's CloudFormation execution role, which is an administrator by
default. So for dev, the PR merge is what stands between a change and the
account: only the owner merges, only with green CI, and the `main`-only branch
policy keeps any other branch out.

Prod: `.github/workflows/deploy-prod.yml` starts on its own when a merge's dev
deploy succeeds (and deploys that same commit), or by hand (Actions → Deploy
prod backend → Run workflow). It tests, waits in the `prod` environment for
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
4. Google sign-in (optional): create an OAuth client in Google Cloud. Store its
   secret once with
   `aws ssm put-parameter --name /gerdquest/dev/identity/google-client-secret --type String --value <secret>`,
   then deploy with `-c googleClientId=<id>`. The secret stays out of the
   template, but CloudFormation shows the resolved value to anyone in the
   account who can view the stack's parameters. That's acceptable for a
   one-person account; switch to Secrets Manager if others get access.

## Secrets: what may go where

Nothing that can be charged or misused may be visible: not in the repo, the
built site, a template, a log or a PR. CI enforces it: gitleaks scans the
repository and its history, `npm run scan:secrets` scans the built site, the
build refuses any `VITE_*` variable named like a credential (those ship to
every player), and a guardrail test scans every synthesized template.

| Value | Where it lives |
|---|---|
| Google client **ID**, user pool ID, web client ID, API URL | Public by design: config, SSM `String`, the game's code |
| Google client **secret** | SSM parameter referenced by the template (step 4); never in `-c` context, code or a `VITE_*` variable |
| AWS credentials | Never stored: SSO locally; the GitHub OIDC role (`gerdquest-dev-deploy` stack) in Actions |
| Deploy role ARN, Google client ID | `dev` GitHub environment *variables* (public values) |
| Future Stripe / Discord secrets | GitHub environment secrets or SSM, read by the Lambda at run time; never in the bundle |
