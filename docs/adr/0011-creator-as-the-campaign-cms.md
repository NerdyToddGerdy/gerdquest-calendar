# ADR 0011: The creator becomes the source of every campaign

- Status: Accepted (2026-12-14; the owner answered yes to all four decisions below)
- Owner's decision (2026-12-14): "I want the creator to become the source. Basically the CMS. This will further secure the campaign data for the game. I want to make sure no current progress is lost."
- Builds on: ADR 0003 (lazy campaign packs), ADR 0007 (campaign studio), ADR 0005 (service boundaries)

## Context

There are 18 campaign folders:

- **Written (10):** tutorial, newyear, santa, verdant, emberroad, starwake, brightwatch, halcyon, thaw, bottledwind. Each is TypeScript under `packages/engine/src/content/campaigns/`, in the public repo.
- **Outlines only (8):** foolserrand, ribboncourt, longestday, regatta, heathaze, firstterm, hollowlantern, longtable. These are `YEAR.md` files.

The build turns each campaign into a manifest plus one JSON file per month (`monthlyPackFiles`, `packs/<id>/…`). The game fetches only the months a run has reached.

The creator (ADR 0007) edits a draft that **is** a campaign pack (`DraftPack = Campaign`): anything a built-in campaign uses fits in a draft. The form sections don't cover every feature yet, but the JSON section does. So moving the content is mostly about **where packs come from and how they reach players**, not about the format.

**What players' progress depends on:**

- A save holds the campaign id, the page index (`dayIndex`), the start date and ids (heroes, gear, foes, keepsakes, achievements). Its journal is stored against a content stamp (`jrnl.v`), and `journalDrifted` already copes when the stamp changes.
- So progress survives any edit that **keeps the campaign id, the page order and the ids saves refer to**. Text, numbers, art and new pages after the end are safe.

## Decision (proposed): four phases, each its own PR, each shipping without breaking a save

### 1. Every written campaign in the creator (read and edit, nothing published yet)

*Owned (0.76.3, owner's choice 2026-12-21):* `npm run studio:adopt -- --owner <email>` gives the built-in drafts to the owner's account, so the studio lists them as theirs and Monitoring shows their numbers. One already in the catalog (published as a pack, like the other campaigns) is recorded as published. They stay built-ins (guarded, undeletable), and they go back to the game if that account is deleted.

*Built in 0.65.0:* `studio:seed`, `lib/services/studio/seed.ts`, `builtInProblems`. The draft id stays a random studio id; `DraftRow.builtIn` holds the campaign id. The live copy is `builtin/<id>.json` in the drafts bucket.

- **A one-off seed script.** `npm run studio:seed -- --stage dev|prod` builds each built-in pack and stores it as a studio draft with the **same id**, marked `builtIn`. Only owners see these drafts, in a "Built-in campaigns" list.
- **Re-running the seed** refreshes a draft only if it hasn't been edited since. Otherwise it reports the difference.
- **The page-order guard (new, in the creator's checks).** For a `builtIn` draft, a page that's live can't be removed or moved, and a referenced id can't be renamed. The check names the page and the date it went live. New pages, text, stats and art are fine.

### 2. Published packs instead of bundled ones

- **Publishing a built-in draft.** `studio:publish` (owner sign-in, as for any campaign) writes the same manifest and month files, from the draft, to the site bucket's `packs/<id>/`. The game already fetches those, so it needs no change.
- **The stamp.** The published files carry `packVersion` of the published pack, exactly as the built files do now.
- **Old version kept.** The previously published version is kept for rollback (`studio:publish --rollback <id>`).
- **Free stays free.** Built-ins stay free. Publishing them never touches commerce (ADR 0005).
- **Checked against the build.** Until phase 3, CI publishes nothing. A check compares each campaign's published pack to the one built from TypeScript and reports any difference, so the two sources can't drift unnoticed.

### 3. The content leaves the repo

- **When a campaign's published pack has been the source for a release cycle:**
  - remove its TypeScript from the repo;
  - remove its portraits and scene art. They move to the studio's assets, as creator uploads already do.
  - The engine keeps only rules, the tutorial (needed offline and in tests) and the test fixtures.
- **Tests (by style, as now) need packs.** CI downloads the dev stage's published packs with a read-only role, so the style suites keep picking campaigns from catalog data. A small, non-story fixture pack stays in the repo for unit tests that need no network.

### 4. Release by date, free campaigns too (optional, the "secure" part)

- **The limit of phases 1–3.** Out of the repo, a free campaign's month files are still public static files: anyone can fetch December's pages in January.
- **Phase 4.** Serve future months only on their date, through the same date-gated release that paid campaigns use (`registerReleaseLoader`).
- **Cost:** a Lambda call per month opened. At our size this is pennies, and the files can still be cached once released.

## Keeping progress (all phases)

- **Ids never change:** campaign ids, page order and the ids saves refer to. The page-order guard enforces this in the creator, and the publish step checks it again on the server.
- **Saves stay valid:**
  - Before each publish, every e2e save fixture and a sample of real save shapes (from the analytics stage, no personal data) are loaded against the new pack.
  - A failure refuses the publish.
- **Journals:** an edited page's text changes the stamp. Old journal lines stay as they were written (the existing drift handling), so nothing a player wrote or read disappears.
- **Rollback** is one command (phase 2).

## Decisions (owner, 2026-12-14)

1. **Phase 4: yes.** Free campaigns are date-gated too: future months are served only on their date.
2. **Art: yes.** Built-in campaigns' portraits and scenes move to studio assets in phase 3.
3. **Tutorial: yes.** It stays bundled, so a first visit works offline and tests have a pack.
4. **Outlines: yes.** Campaigns from April onwards are written in the creator once phase 1 ships.
   *Tooling (0.75.6):* a campaign written outside the page, as a pack JSON file kept out of the repo, comes in with `npm run studio:import -- <pack.json>... --owner <email> [--stage dev|prod] [--replace]` as the owner's own draft (`lib/services/studio/import.ts`); from there it's edited, play-tested, reviewed and published like any other. `--check` runs only the creator's checks, offline. `SIM_PACKS=<pack.json> npm run sim` plays such a file in the balance simulator. With `--images <dir>` (0.75.8) the pictures the pack names come from `<dir>/<sha256>.webp`: each one not yet on the stage's assets host is checked as the upload route checks it (WebP, at most 1 MB, bytes matching the hash) and uploaded as the owner's, before the draft is stored; one bad or missing picture refuses the pack and uploads nothing.
