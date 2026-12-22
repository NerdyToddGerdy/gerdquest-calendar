# ADR 0006: A `dev` branch before `main`

- Status: Accepted
- Supersedes: ADR 0001 §1 (trunk-based branching)

## Context

The backend has a dev and a prod stage. Under ADR 0001, dev deployed only
after a PR merged into `main`, so a change was first tried on dev after it was
already on `main` and on its way to prod. Some changes also need a dev deploy
before the frontend can use them: a new service's API URL only exists once its
stack is deployed, and it goes into `.env.development` / `.env.production`.

## Decision

Two long-lived branches:

- **`dev`**: feature branches (`feat/...`, `fix/...`) branch from `dev`, and
  their PRs target `dev` and squash-merge. Every merge into `dev` that touches
  the backend deploys the dev stage (`deploy-dev.yml`). The run's summary
  lists each stack's public API URL.
- **`main`**: changes only through a **release PR** from `dev` to `main`,
  merged with a **merge commit** (not squash), so `dev` stays an ancestor of
  `main` and the next release has no conflicts. A merge into `main` publishes
  the site (`pages.yml`) and, for a backend change, starts the prod deploy,
  which waits for the owner's approval (`deploy-prod.yml`). Since 0.76.9 the
  site waits for that deploy: `pages.yml` uploads nothing while the newest
  backend change on `main` isn't live, and runs again when it is.

Every PR, into `dev` or `main`, runs the full CI. A PR into `dev` merges as
soon as its CI is green, with no approval step (the owner asked for this on
2026-12-12): GitHub auto-merge once the `dev` ruleset requires the checks,
and until then Claude merges it after watching CI pass. Merging as a person
(not with the workflow token) keeps every push workflow, including the dev
deploy, running. A release PR into `main` is merged only with the owner's
explicit approval. Feature PRs still bump the version and changelog; a release PR adds
nothing of its own.

Repository settings:

- Ruleset `dev protection` (branch `dev`): PRs only, required checks `lint`,
  `typecheck`, `test`, `build`, `e2e` (up to date), squash only, linear
  history, no force pushes or deletion.
- Ruleset `main protection` (default branch): PRs only, required checks (not
  "up to date", since `main` only ever receives `dev`), merge commits only, no
  force pushes or deletion. Linear history is no longer required.
- GitHub environment `dev`: deployment branch `dev` only. `prod`: `main` only,
  with the owner as required reviewer.

## Consequences

- A change can be tried on the dev backend (and with `npm run dev` against it)
  before it reaches `main` and the live site.
- Two PRs for each change that ships: the feature PR and a release PR, which
  may carry several features.
- Hotfixes also go through `dev`; there is no path into `main` that skips it.
- If someone merges two backend PRs into `dev`, dev runs both until the next
  release; prod gets them together.
