# Changelog

All notable changes to Questender. Versions follow [Semantic Versioning](https://semver.org/);
the format follows [Keep a Changelog](https://keepachangelog.com/).

The player-facing version of this list is `src/changelog.ts`, shown under
Settings → What's new. Add every release to both, and bump `package.json`
(a test checks that it matches the newest entry in `src/changelog.ts`).

Versions before 0.5.0 were reconstructed after the fact from the code.

## [0.81.2] — 2027-01-01

### Fixed
- Studio: coming back to the page while a save was still on its way skipped the check for another device's newer save, so an older version stayed on screen. The check now waits for the save. Typing in the meantime still wins.

## [0.81.1] — 2026-12-31

### Fixed
- Studio: an upload put its picture on the draft as it was when the file was picked, undoing anything edited meanwhile. It now goes on the newest draft (`useLatest`). If the editor closes first (another day or section), the picture isn't added, where before the whole old draft came back; the uploading note says to stay on the page.

## [0.81.0] — 2026-12-24

### Added
- **Other pictures for a page** (pack format 9): a page's `imageIf` lists pictures that replace its `image`, each with an `if` like an opening's (a flag, a legacy mark, `won:`/`lost:<page>`, or `!` for its absence). The first that fits is shown. The pack check wants the page's own `image` too, and an `if` that some page sets; the studio server checks and copies these pictures like any other. The studio edits them under Days → Picture → Other pictures.

### Fixed
- An option gated by a story flag showed the flag's raw id ("Legacy: some_flag"). It now says "Because of what you did earlier", or "Depends on what you did earlier" while locked. Named chapter marks read as before.

## [0.80.1] — 2026-12-24

### Added
- Privacy page 2.11: rights over your data, storage outside your country, and where to complain. Terms 1.9: refunds (nothing is sold yet), copyright reports, pictures made with AI, consumer rights.
- The token menu and the studio's sign-in page say what an account agrees to, and that it is for 13 and older.

### Fixed
- The test that keeps both policies' dates in step compared nothing, and they had drifted apart.
- Accessibility (axe, WCAG 2.2 AA): the date on a day page has a role for its label, and the choices in Keepsakes are lists inside radio groups.

## [0.80.0] — 2026-12-24

### Added
- **Idle motion in day scenes**, for every campaign: characters breathe, and flying ones (enemy craft, a ridden friend and everyone in the air with them) hover. CSS only (`src/styles/05-sheet.css`).
- **Weather over a page's scene** (pack format 8): a page's `weather` is `rain`, `snow`, `pollen`, `glints` or `smoke`. Its code and styles load only on pages that have some. The studio edits it under Days → Picture, and shows it on the picture there.
- **Scene motion** in Settings → Appearance. Scenes are also still when the device asks for reduced motion, and stop while off screen (`src/ui/sceneMotion.ts`).

## [0.79.0] — 2026-12-23

### Added
- **The hero can ride a friend** (pack format 7): a page's `mount` names a friend from `content.friends`, and the friend's `seat` says where the rider sits. The hero's legs fade out at the seat (hero pictures stand), and foes and other friends in the scene are lifted into the air. If the friend's picture is missing or can't load, everyone stands as usual.
- The studio edits both: Days → Picture → The hero rides, and Characters → friends → If the hero rides them.

## [0.78.0] — 2026-12-22

### Added
- **Friends in a page's scene** (pack format 6): `content.friends` (`id`, `name`, `image`) and a page's `friends` (up to two ids). They stand facing the hero, or smaller at the hero's side in a fight. No part in the rules. A paid campaign's friends stay on the server until a released page names them.
- **`boss: true` on a foe** (pack format 6): drawn large and tagged, which only foes with built-in drawn art were before. Studio campaigns already published keep their look until their foes are ticked in the creator and published again.
- The studio edits both: Characters → friends, Days → Picture → Friends in the scene, and a tick on each foe.

## [0.77.0] — 2026-12-22

### Changed
- **New visual design, from a printed tear-off calendar.** Besley (a Clarendon slab) and Instrument Sans replace Cormorant Garamond and Inter. The palette is navy ink, white leaves and a cool grey desk, with lamp yellow (`--mark`) for today. Headings are ink; the accent colour is only for things you can press.
- `src/styles/16-printed.css` replaces `16-one-lamp.css`: bevelled frames, wooden shelves, sunken wells and the swinging season button are gone. Earned page edges still frame the whole page.
- The landing page is rebuilt: today's page as the hero, drawn as a tear-off pad (binding, torn strip, curled corner), a real page quoted, and the campaigns shown with their art (`public/art/`, exported from the game's scenes by `scripts/landing-art.mjs`). It no longer talks about where saves are kept.
- Every site page's footer links to nerdygerdy.net.
- Appearance (system, light or dark) moved from Keepsakes to the top of Settings.
- The empty desk, Shelf, month view, studio header and share image (`og.png`) match.

### Fixed
- The top bar e2e test measures with animations off; it could catch the season button mid-swing.

## [0.76.9] — 2026-12-22

### Fixed
- **Cloud sync could lose play made while it waited on the network** (`src/cloud/sync.ts`). A calendar note written during a sync was marked as sent, then replaced by the account's older notes. A campaign played on during a download was overwritten by the downloaded copy; that is now a "two copies" question. Slots are compared by "saved at another time" instead of "saved later", so another device's fast clock can't hide play here.
- **A studio save that lost a race replaced the winner's pack.** Each save writes `drafts/<id>/<packKey>.json`, and the draft's row names the one that counts. Older drafts are read from `drafts/<id>.json` until their next save. Rolling the studio API back past this version would show drafts saved since as empty.
- **Approving names the revision the admin saw** (`approveDraftSchema`): a draft saved since is refused with 409. Sending for review is tied to the checked revision too.
- **A full or blocked browser storage was silent.** Saves report whether they were stored, and `SaveNotice` says when they weren't. The slot index no longer gets a new time when the save itself didn't fit.

### Security
- **Content-Security-Policy on the site** (`infra/cdk/lib/services/site/csp.mjs`): own scripts only, and calls only to the hosts in `.env.production` / `.env.development`. The e2e server sends the same policy, so a page that breaks it fails CI. The landing page's inline scripts are now files.

### Changed
- **The prod site waits for its backend** (`pages.yml`, `.github/scripts/backend-ready.sh`): nothing is uploaded while the newest backend change on `main` isn't live; approving the BE deploy releases both.
- The top bar e2e test waits for the real font and asks for 2px to spare.
- The landing page no longer says nothing is uploaded or that every campaign is a year; the privacy page (2.10) mentions the anonymous counts for players without an account.
- `LICENSE`: all rights reserved, with third-party parts under their own licences.
- `App.tsx` is split into `App.tsx`, `Game.tsx`, `settle.ts` and `deskStore.ts`, and `App.css` into `src/styles/`, imported in the same order.

## [0.76.8] — 2026-12-22

### Fixed
- **The top bar overflowed a 360px phone by 1px.** The prod FE deploy of the 0.76.7 release failed `topbar.e2e.ts` ("207>206"): the CI machine measured "Calendar" 2px wider than local runs did, and the 0.76.3 fit had left no room to spare. At 380px and below, the view switch's gap is now 2px and the Bookshop/Studio buttons are 32px wide, leaving about 5px spare.

## [0.76.7] — 2026-12-22

### Added
- **Bookshop covers.** A studio campaign's card shows its cover picture: the studio's own upload (`theme.cover`, Campaign tab → Bookshop cover, with shelf and counter previews), or else the first page that has a picture. Before, every card drew a built-in scene, so imported campaigns showed whatever scene they named (three on dev showed the harbour lighthouse).
- Publishing moves the cover out of the pack and into the catalog row's `cover` (`liftCover` in `commerce/publish.ts`). `GET /v1/catalog` returns it next to `entry`. Packs and entries never carry it, so older apps, whose schemas are strict, still read every pack, listing and library entry, and no pack format bump is needed.
- The studio checks the cover like any other picture, and Send to prod copies it.
- `npm run pack:covers -- --stage dev|prod [--apply]`: gives campaigns published before this their first page's picture.

## [0.76.6] — 2026-12-22

### Added
- **Send to prod answers back** (ADR 0012, update 0.76.6). Prod's `Promote` function puts `CampaignPromotionResult` (`ready` / `needs_fixes` / `refused`, with a reason) on dev's bus. Dev's new `PromoteResult` function records it on the draft's `sentTo`, for the latest send only. Rows read "ready on prod", "fixes on prod" or "refused by prod".
- **Warnings before replacing.** The Publish confirm names campaigns already live on this stage (from the catalog the page already holds). The Send to prod confirm names campaigns sent before, and why prod refused one (`confirmWarnings`, `sentLabel` in `campaignRows.ts`).

## [0.76.5] — 2026-12-21

### Fixed
- **Built-in campaigns failed with a 500 in the studio on AWS** (`studio-stack.ts`). Opening, saving and sending a built-in check its edits against its live copy (`builtin/<id>.json` in the drafts bucket, ADR 0011), but the API function was only allowed `drafts/*`. S3 answered Access Denied, which the page showed as "studio API 500" (seen on bulk Send for review). This dates from 0.65.0; the in-memory tests couldn't catch it. The function now has read access to `builtin/*`, and the stack test checks it.

## [0.76.4] — 2026-12-21

### Added
- **Send to prod** (ADR 0012, update 0.76.4). On the dev studio, admins can send campaigns published on dev to prod: `POST /v1/drafts/{id}/promote` puts `CampaignPromoted` on prod's bus (shared account only), with a presigned pack link and dev's image host. On prod, the `Promote` function (`lib/services/studio/promote.ts`) copies the pictures, checking each, and stores the campaign as Ready to publish (or Needs fixes with a note). The creator is found by email or held as `pending:<email>` until they sign in. Sending again replaces the copy. Rows show "sent to prod" / "from dev" (`sentTo` / `sentFrom`). New dev dependency: `@aws-sdk/s3-request-presigner` (infra).

## [0.76.3] — 2026-12-21

### Changed
- **Header** (`TopBar`, `Desk`, `Studio`): the Bookshop button moves into the view switch beside Day / Calendar / Shelf. A new **Studio** button (`StudioLink`) follows it for accounts with creator access (`signedInCreator`), and it's marked current on the creator page.

### Added
- **Bulk Send for review** (`campaignRows` `sendForReview`, admins): sends every ticked draft or Needs fixes campaign to Needs review, after one rights confirmation (`RightsDialog`). It's held back while a ticked draft has problems.
- **`npm run studio:adopt -- --owner <email> [--stage] [--apply]`** (`lib/services/studio/adopt.ts`): gives the built-in drafts ("The game") to an account and announces it as their owner, so their numbers show in its Monitoring. A built-in already in the stage's catalog (published as a pack) is recorded as published, or taken down if the catalog archived it. An edited one stays a draft, with the live version recorded. They stay built-ins: still guarded, still undeletable, not counted against the draft limit. Deleting the owning account hands them back to the game (`repo.setOwner`).
- **Load budget**: the play page's styles budget goes from 23 to 23.5 KB for the Studio button (23.0 now).

## [0.76.2] — 2026-12-21

### Changed
- **Studio editor layout** (`create.css`, `CampaignSection`, `CharactersSection`, `FoesSection`, `PortraitImage`): two columns on wide screens (one under 760px). A hero's words and abilities go on the left, and its stats, fight numbers and picture on the right. A portrait sits beside its upload controls.
- **Days** (`DaysSection`, `DayImage`): a calendar tile shows its whole picture as a small thumbnail above the title, not a zoomed-in crop behind it. The open day has a sticky bar (day, date, previous/next, move, remove) and three panels: Words, Picture (with the drawn background) and What happens.
- **List items** (`fields.tsx` `Item`): an optional `meta` line and `thumb` picture in the summary. Heroes show their title, health, weapon and abilities; foes show their numbers; achievements show their unlock and hint, plus a preview of the shelf tiles (locked and earned).
- **Load budget**: the studio's styles budget goes from 6.2 to 6.8 KB for this layout (6.2 now).

## [0.76.1] — 2026-12-21

### Fixed
- **Sending for review stuck** (`Studio.tsx`): "Back to your campaigns" always saved, even with nothing new. A save resets a sent campaign to `draft` on the server, so sending and then going back undid the send. It now saves only edits not saved yet.

### Added
- **Seasonal campaigns in the studio** (`CampaignSection.tsx`, `model.ts`): Campaign → Calendar now asks when a run starts. "Every year, on the 1st of a month" sets the pack's `season: { month, label }` (the label defaults to "<Month> event") and dates pages one a day from the 1st, without weekend pages. "Any time" keeps the start weekday as before. For example, Fool's Errand is April, starting April 1.

### Changed
- **Check and send is the last section** of a campaign, after Campaign JSON and Testers.

## [0.76.0] — 2026-12-21

### Added
- **One campaigns table in the studio** (`CampaignTable.tsx`, `campaignRows.ts`): the separate sections (Your campaigns, Built-in, Other creators' drafts, Shared with you, To review, Published) are now one table with Owner and Status columns. Admins also see catalog entries that have no studio draft, as read-only rows. It has a search box, status chips with counts and an owner select, and every column sorts. The view, filters and sort are kept in the page address. Each row has a checkbox, with select-all for the rows shown. The toolbar's actions are enabled only when they apply to every ticked row, and a disabled button's tooltip names the row that stops it (`actionsFor`). Bulk runs go one row at a time, and the rows that failed stay ticked. A Columns menu shows or hides columns per view, remembered in localStorage.
- **Monitoring view**: started, finished, completion %, pages played, pages per run, rating, a sparkline trend (second half of the period against the first) and the published date, over 7/30/90/365 days.
- **Campaign lifecycle** (`api-types/studio`, `DRAFT_STATUSES`): `draft → submitted (Needs review) → in_review → approved (Ready to publish) → published → taken_down`, plus `needs_fixes`. Opening a sent draft as an admin calls `POST /v1/drafts/{id}/review`. Sending back now goes to `needs_fixes` (it used to go to `draft`), which survives saves until the draft is sent again. `POST /v1/drafts/{id}/published` and `/taken-down` record what the commerce service did, so creators see the real status. `DraftSummary.published` keeps the live version while a newer one is written. `studio:publish` records its publishes too.
- **Creator-visible analytics** (ADR 0013): the studio announces `CampaignOwnerSet { campaignId, owner }` on the bus when a campaign is published, when accounts merge and when an account is deleted. Analytics keeps the owners in its own table (`OWNERS / CAMPAIGN#<id>`), and `GET /v1/creator/campaigns` returns only the caller's own campaigns. Both stats routes add `daily` (pages per day). Run `npm run studio:owners -- --stage <dev|prod> --apply` once per stage after deploying, to backfill campaigns published earlier.

### Removed
- `Review.tsx` and `Published.tsx`: their actions moved to the toolbar.

### Changed
- **Load budget** (`load-budget.json`): the creator page's first load is raised to js 140 / css 6.2 (from 132 / 5) for the campaigns table, which measures 135.4 / 5.6.

## [0.75.9] — 2026-12-21

### Changed
- **Owned books wear a sash** (`NewCampaign.tsx`, `App.css`): in the Bookshop, a book the player owns (bought or given, `ownedCampaigns()`) gets a diagonal "Owned" ribbon across its top-right corner, in place of the small badge on its cover. The counter keeps the Owned badge.

## [0.75.8] — 2026-12-21

### Added
- **`studio:import --images <dir>`: a campaign's pictures come with it** (`infra/cdk/lib/services/studio/import.ts`, `scripts/studio-import.ts`): pictures can only be uploaded from the creator page in a browser, one at a time, and the eight monthly campaigns have drawn art (about 20 pictures each). With `--images`, every picture a pack names (`img/<sha256>.webp`: pages, heroes, foes) that isn't on the stage's assets host yet is read from `<dir>/<sha256>.webp`, checked exactly as the upload route checks it (`imageProblem`: a WebP, at most `MAX_IMAGE_BYTES`, bytes matching the hash), sent to the assets bucket and recorded as the owner's upload, before the draft is stored. A missing or failing picture refuses the pack and uploads nothing. `--check --images <dir>` counts a picture as uploaded if its file is there and would pass.

### Tests
- `infra/cdk/test/studio.test.ts`: pictures are uploaded from the files beside the pack, once, as the owner's (one already uploaded is skipped; importing again sends nothing); a picture that is missing, over 1 MB, not WebP or doesn't match its hash refuses the pack, uploading nothing and storing no draft.

## [0.75.7] — 2026-12-21

### Added
- **Counted requirements** (`packages/engine/src/engine/state.ts`, `requirement.ts`): an option's `requires` may be `<prefix>*>=<n>`, "at least n of the run's flags or legacy marks starting with prefix" (`tb_guest_*>=12`); `!` in front asks for fewer. Before, "all of them" goals needed a chain of miss flags. The pack check (`countProblems` in `packSchema.ts`) refuses a count the pages can never reach and names a malformed one.
- **Two new achievement unlocks** (`achievements.ts`, `packSchema.ts`): `{kind: "flagCount", prefix, n}`, and `{kind: "seasons", n}`, a seasonal campaign played in n different years ("Back next April", as the built-in "Back next March" does with `seasonYears`). The pack check makes sure a flag count is reachable and that `seasons` is only on a seasonal campaign. The creator's Achievements section offers both.
- **Five to eight keepsakes** (`packSchema.ts`): `rewards.milestones` and `rewards.keepsakes` may each have 5–8 entries, one keepsake per milestone (was exactly 5). Ids stay `<campaign>-k<days>`; the looks still come at milestones 1–3.

### Changed
- The creator's "Only with" hint and `docs/campaign-format.md` explain counts.

### Tests
- `tests/pack-achievements.test.ts`: a counted requirement needs that many distinct flags or marks and `!` asks for fewer; the pack check refuses an unreachable or malformed count; `flagCount` unlocks at its number and must be reachable; `seasons` needs a seasonal campaign and runs started in that many years.
- `tests/pack-rewards.test.tsx`: five to eight keepsakes, one per milestone; nine, or a mismatch, are refused.

## [0.75.6] — 2026-12-21

### Added
- **`npm run studio:import`: a campaign written as a pack file becomes a studio draft** (`infra/cdk/lib/services/studio/import.ts`, `scripts/studio-import.ts`; ADR 0011, decision 4): the monthly campaigns from April on are written for the creator, not the repo. `studio:import -- <pack.json>... --owner <email> [--stage dev|prod]` checks each file as the creator does (`packProblems`) and stores it as that account's draft, with its problems counted (saving never fails on them). A campaign the game ships with is refused (that's `studio:seed`'s job), and so is a second copy unless `--replace`, which only ever overwrites a draft still in `draft` (never one submitted or approved). `--check` runs only the checks, with no AWS calls.
- **`SIM_PACKS`: the balance simulator plays pack files** (`tests/sim/balance.sim.ts`): `SIM_PACKS=<pack.json>[,…] npm run sim` checks each file as the game does and simulates it alone, beside the shared base content, so a studio campaign is balanced before it's imported.

### Tests
- `infra/cdk/test/studio.test.ts`: an imported pack is the owner's draft, checked, and in their list; a pack with problems is stored and counted; a shipped campaign and a second copy are refused, and `--replace` overwrites the draft in place; a submitted draft is never replaced.

## [0.75.5] — 2026-12-21

### Changed
- **The Bookshop's event banner names the month** (`src/ui/NewCampaign.tsx`): "Holiday event · starts on the 1st every year" didn't say which 1st. It now reads "starts December 1 every year", taken from the campaign's `season.month` (January for the New Year event, February for the thaw, and so on).

### Tests
- `tests/e2e/holiday.e2e.ts`, `newyear.e2e.ts`, `thaw.e2e.ts`: each banner names its month.

## [0.75.4] — 2026-12-19

### Fixed
- **A page finished in the first hour after midnight on its own day missed its seal** (`packages/engine/src/engine/rank.ts`): the grace hour counts play just after midnight as the day before, so yesterday's page still seals. But it applied to every page, so the page that had just unlocked was stored with yesterday's date, before its own, and got the plain seal and base XP. New `completionDay` stores the calendar day when it falls inside the page's dates, and the grace day otherwise: the grace hour now only ever helps. Gold is checked for both days. The prod deploy's e2e run (at 00:05 UTC) caught it; the same tests fail on 0.74.3 in that hour.

### Tests
- `tests/rank.test.ts`: just after midnight, the page whose day has just begun seals with its own date, yesterday's page still seals for yesterday, and a page from two days back is still late.

## [0.75.3] — 2026-12-19

### Fixed
- **A first sign-in, or a stale device, could overwrite newer play: now the player chooses** (`src/cloud/sync.ts`, `src/ui/TwoCopies.tsx`, `src/cloud/index.ts`, `App.tsx`): when both copies of a campaign had changed, or the device had never synced it (a first sign-in, or a device carried over from the old address), the copy with the later `updated` save time won outright. Save time isn't play: a stale device re-saving its old copies (a desk-wide save, such as the › next-date arrow) stamped them newest, and they beat days of real play. The owner lost three days that way. Now `resolve` fetches the account's copy: if it's the same game, the slot is just noted as synced; if it differs, neither copy replaces the other and the slot becomes a `SlotConflict`. A dialog, "Two versions of …", shows each copy's page (or Finished), last save and hero, marks the one played further (`aheadOf`: finished, then `dayIndex`) as a hint, and asks: **Keep this device's** or **Keep your account's** (`CloudSync.choose`). The kept copy replaces the other everywhere. **Decide later** leaves both as they are and asks again next visit. This applies in a full sync and when a send is refused for a stale rev; sign-out forgets the questions. The dialog and its styles (`TwoCopies.css`) load on first use (`lazyScreens.tsx`), outside the play page's first-load budget.

### Tests
- `tests/cloud-sync.test.ts`: a first sign-in with a different account copy asks and changes neither side, even after further syncs and sends; choosing this device's copy replaces the account's and the other device follows; choosing the account's replaces this device's and tells the desk; a stale device's later re-save asks instead of overwriting; identical copies ask nothing and sync quietly after; sign-out forgets the questions; the older two-devices test now expects a question.
- `tests/two-copies.test.tsx`: the dialog shows both copies by page, the further-along hint (none when level), Finished, both choices and Decide later.

## [0.75.2] — 2026-12-19

### Added
- **Signed-out screen when a sign-in runs out** (`SignedOut.tsx`, `auth.ts`, `cloud/lapsed.ts`, `App.tsx`): when Cognito refuses the refresh token (revoked or expired), `accessToken` now records whose sign-in lapsed (`gerdquest.auth.lapsed`: email and `sub`) before dropping the session. While that marker is set and nobody is signed in, the app shows "You've been signed out" (an alert) in place of the desk, so the account's campaigns aren't played on unaware that nothing syncs. They stay on the device, hidden. **Sign in again** goes to Cognito. On return, the same account keeps its desk and sync ledger, so unsent play goes up; a different account gets the desk and ledger cleared before its first sync (`clearDesk`, the same clearing as sign-out without the reload marker). **Play without an account instead** (a second, explained step) runs the sign-out clearing and reloads to an empty desk. A sign-out the player chooses, or a sign-in service that's down (5xx/offline), is not a lapse. Accounts stay optional (ADR 0004): players who never signed in keep their desk as before. The screen and its styles (`SignedOut.css`) load on first use (`lazyScreens.tsx`), outside the play page's first-load budget, which they had pushed to 23.0 kB > 23 kB of CSS.

## [0.75.1] — 2026-12-19

### Changed
- **Admin viewer: a graph in each tab** (`tools/analytics-tui/analytics_tui.py`): the "Active players per day" sparkline above the tabs is gone. Each tab with numbers by day now has its own graph at the top: Daily, active players; Campaigns, campaigns started; Costs, spend (as before); Feedback, messages per day (every message in the window, whatever kind or status is shown). Heroes, Counters and Creators have no daily numbers, so no graph. A sparkline has no axes, so each label gives the total and the busiest day (`trend_label`).
- **Admin viewer, Costs tab: split by stage** (`infra/cdk/scripts/cost-data.ts`, `analytics_tui.py`): the services table has a column per stage (dev, prod, any other) plus "untagged", a Total, then the same for last month ending with last month's total, and an "All services" row. The stage-only table is gone. The report gains `services[].byStage`, `services[].lastMonthByStage`, `stageColumns` and `stageTotals`; the fetch was already grouped by the `stage` tag, so it makes no extra Cost Explorer requests. Costs that can't be tagged (Route 53 hosted zones, Cost Explorer) stay visible under untagged. A report cached before this change still shows (This month and Last month only). **The `stage` cost allocation tag is inactive in Billing**, so until it's activated everything shows as untagged, and AWS splits only costs from activation on.
- **Admin viewer, Costs tab: a full month at the current rate** (`cost-data.ts`, `cost-report.ts`, `analytics_tui.py`): AWS's forecast is month-to-date plus the days left, so a change moves it only for those days. `fullMonth` prices a whole month at today's rate: the month's charges that land on the 1st (Route 53 hosted zones), counted once with a day's use taken back out, plus a daily rate × the days in this month. Two rates: the average of the last 7 complete days (never today, never a 1st) and the latest complete day, which shows a change fastest. One-off charges (Amazon Registrar, a domain's yearly renewal) are left out. Shown under the summary line and in `npm run costs`. A cached report without the new fields is fetched again rather than shown stale. Cost Explorer lags up to a day, so the latest day may still be filling in.

### Tests
- `tools/analytics-tui/test_analytics_tui.py` (`npm run admin:test`, needs Python with textual and pytest; not in CI): no graph above the tabs, each daily tab plots its own measure and only shows with its tab, feedback per day, the cost table's columns, totals row and last month, and an old cached report.
- `infra/cdk/test/costs.test.ts`: per-service splits for both months, stage column order, untagged shared costs, totals that add up to each month's total, and the untagged-only case. Full month: monthly charges once plus 31 days at each rate, a change showing in full, one-offs and today left out, none without a complete day, and last month's 1st early in a month.

## [0.74.4] — 2026-12-19

### Fixed
- **Progress sync loop** (`progress.ts`, `App.tsx`): `syncProgress` filtered the record's existing days to today, so a device behind another device's clock (here, the local dev date override set to 2027-01-08) dropped the later days on every settle. The next sync merged them back from the cloud, the app applied that as a change, and it synced again every ~2s, forever. One dev account's progress reached rev 82,000+ and the dev saves API took ~154k requests a day (most of December's API Gateway and DynamoDB cost). Now only days newly folded in from campaigns stop at today, and days already recorded are kept. The app also keeps the same progress object when a remote update changes nothing, so an equal record doesn't trigger another sync. Tests: a two-device sync settles in at most 2 syncs, and `syncProgress` keeps recorded later days.

## [0.74.3] — 2026-12-17

### Fixed
- **Phone tab row overlap** (`App.css`): a leftover `.tabs-bar { top: … }` from when the tab bar was sticky pushed it 52px down onto the panel tools (Journal, Notes, More) at ≤600px, since 0.73.6 made it scroll away (position: relative).
- **Festive Bookshop button on hover** (`App.css`): the base `button:hover:not(:disabled)` background (higher specificity) replaced the event gradient, leaving white text on cream. The festive backgrounds now cover `:hover` too, with a slight brightening.
- **Last shelf plank** (`App.css`): the plank under the last row of books was drawn in the shelf's bottom margin, outside its box, so it never painted (one-row shelves had none). It's now bottom padding.
- **Book titles** (`App.css`): `.book-title` and `.spine-title` used an undefined `--serif`, so Open stories titles fell back to the sans. They now use `--display`. An audit found no other undefined custom properties.
- **Notes explanation** (`App.css`): the label was inline, so its first line was indented by the page margin and the rest wasn't. It's now a block.

### Changed
- **Calendar year view and day panel match the seals** (`CalendarView.tsx`, `DayPanel.tsx`): year dots are wax (sealed), grey (late), gold (gold day) or a hollow ring (waiting). They used to be green for completed and a filled accent dot for available. The day panel shows a seal and "Completed on its day/late" instead of ✓ "Completed". "Your entries" is a sentence-case serif heading instead of the only all-caps label.
- **Shelf achievements fold** (`Shelf.tsx`): earned ones, then the next 3 locked, then the shared `MoreToFind` tile.
- **One style for text fields and links** (`index.css`): text inputs and textareas without their own class get the shared look (paper well, thin rule, 6px radius) and a visible focus ring, via `:where()` so any component class still wins. This fixes the plain browser look of the pause date picker and share card caption. Links default to the accent colour, so the campaign studio's links are no longer browser blue. The notes textarea uses the same well colour as the other fields.
- **Headings** (`App.css`): the Shelf title matches the Bookshop title (accent, same size), and the Bookshop's section headings ("This season", "Campaigns", "Coming up") use the accent like section headings elsewhere.
- **Bookshop counter** (`App.css`): "When does your story begin?" is a plain heading with its note on its own line. As a wrapped legend it used to break the fieldset border.
- **Settings** (`App.css`): a lone button in a section (tutorial tips) fits its label instead of spanning the panel.

## [0.74.2] — 2026-12-17

### Changed
- **Tutorial covers Rank and seals** (`Tutorial.tsx`, tutorial `days/index.ts`, `ClosingCard.tsx`): three new one-time tips, shown in this order: "A plain seal" (`.seal-mark .seal-late`), "Sealed on its day" (`.seal-mark .seal-sealed`, which also mentions the multiplier and gold seals) and "XP for your Rank" (`.seal-mark .xp-toast`). The see-you-tomorrow tip now mentions account saves and the holiday pause. In the practice week, page 1's note says practice pages get plain seals (they're all dated last week), and on page 7 Tack explains XP, ranks, wax seals, forgiving catch-up and the pause. The tutorial's closing card says a new campaign starts a week back. Tests: `tutorial-campaign.test.ts` checks the practice week mentions XP, wax and plain seals and the pause; `rank.e2e.ts` checks the seal and XP tips appear in order.

## [0.74.1] — 2026-12-17

### Changed
- **Calendar seals replace checkmarks** (`CalendarView.tsx`, `rank-seals.css`, `App.css`): each finished page shows its own seal per campaign (`pageSeal` by slot and page): wax in the campaign's colour if sealed on its day, grey if late or not recorded. A gold day shows one gold seal instead. The ✓ glyph is gone. Available pages are a hollow dashed ring in the campaign's colour (solid on phones) so they don't read as seals. Cell labels say "Completed on its day" or "Completed late" per campaign. The legend has seal items with on-day and late counts, plus the gold seal.

## [0.74.0] — 2026-12-17

- **Avatar Rank, wax seals and the share card** (see `docs/rank.md`). Avatar-only: no hero numbers change.
  - **Engine:** `rankConfig.ts` (every tuning number) and `rank.ts` (pure XP, multiplier, seals, gold days, pauses, curve, unlocks, stickers, sanitize and merge), stored as `Progress.rank` and synced with progress. XP, multiplier and rank are computed from stored completions; a high-water mark keeps unlocks through any retune.
  - **Decisions:** 60-minute grace period; "Rank" (heroes keep "Level"); diminishing XP behind a flag, off; back-levelling at a flat 1.15x with no retroactive seals (saves have no completion times).
  - **Unlocks** reuse the keepsake lists: rank rims and the lantern token join `cosmetics()` (hint "Reach rank N."), the vellum paper is a `DESK_STYLES` look keyed by its unlock id.
  - **Web:** `src/rank/` (clock seam, run adapter, context); `src/ui/rank/` (ring and badge, seals and sound, XP toasts, reveal and welcome, pause controls, lazy share card editor).
  - **Server time** comes from `src/rank/clock.ts`, the device clock until the backend supplies one.
  - `npm run rank:days` prints days-to-rank for 1, 2 and 5 campaigns.
  - **Copy link on hold** (`ShareEditor.tsx`, `share.css`): each card will need its own address (backend work), so Copy link is shown greyed (`aria-disabled`) with a "Coming soon" tooltip on hover or focus, and does nothing. `copyLink()` stays in `exportCard.ts` for later.
  - **Sticker tray pictures** (`ShareEditor.tsx`, `share.css`): the share card's sticker buttons show the sticker art (tokens drawn live) instead of names; the name stays as the tooltip and the accessible label.
  - **Mid-year achievements** (`MID_YEAR` in `achievements.ts`, `tests/mid-year-achievements.test.ts`): ten new achievements for days played (30/100/200), pages finished across campaigns (500/1,000, from Rank's record or the runs' journals, whichever is more), weekly chests (10/26), seals (50 sealed days, first gold day) and halfway through a year-long campaign (picked by data: no season, 200+ pages). A five-campaign desk started a week apart (simulated) used to go 236 days without one (days 27–261); the longest gap is now 71.
  - **The stamp press** (`Seal.tsx`, `sealArt.ts` `STAMP_SVG`, `rank-seals.css`, `sound/seal.ts`): the day page's seal is 120px (92 on phones) beside "Page complete", with the campaign's initial pressed in and a raised lip lit from the top left. A fresh seal is pressed by a brass stamp over 1.65s (drop, impact at 0.66s, wax spreads and squishes, stamp lifts, a glint). The sound is timed to it: a knock and a low thud on impact, a squelch, a peel as it lifts. Reduced motion shows the seal without the stamp.
  - **Keepsakes fold locked items** (`src/ui/lockedNear.ts`, `src/ui/MoreToFind.tsx`): tokens, borders, looks, Rank and each campaign book's keepsakes show only what's within reach (campaigns started, desk-wide achievements, the next two ranks, a book's next keepsake). The rest sit behind one toggle tile, "+N more to find" / "Show fewer".

## [0.73.6] — 2026-12-17

- **"One lamp" depth pass** (`src/App.css`, end of file). The page is lit like the 3D dice, whose lamp is up and to the left, so every shadow falls down and to the right.
  - **Desk:** `--lamp` lays two gradients over `--bg`, a soft pool of light at the top left and shade at the bottom right. They're fixed to the screen, and the sticky tabs bar uses the same background, so there's no seam.
  - **The day page** sits in a picture frame, 10px wide (6px on phones).
    - **Colour:** the campaign's colour (`--camp`, now set on the campaign layout), or the page edge the player chose (`--edge`). This replaces the old 2px edge border.
    - **Face:** rounded corners, with each side shaded for a lamp at the top left (top and left lit, right and bottom in shade), with a dark inner lip that shades the paper and a soft drop shadow (`--lift`).
  - **The character sheet** sits in a slim 4px rim (`--rim`).
  - **Roll panel:** a tray sunk into the page, a little darker, with its shadow on the top-left inner wall.
  - **The flat die face** casts a drop shadow.
  - **Primary buttons** are raised, with a lit top edge, and press down when clicked.
  - **The open campaign tab** is framed like its page, in the same colour. The other tabs sit back, behind it.
  - **The calendar** is a framed board, with each day's square a slightly raised page. Today's square stands highest and other months' days are sunk.
  - **Books:** the Shelf's open-story books have a shaded spine, the shelf spines are curved, and the shelf is a wooden plank with a shadow under it.
  - **The character sheet's stats** are stamped into it, and the health bar is a groove.
  - **Choices** are index cards on the page, and a chosen one is pressed down. The Buy, Sell and Use buttons are raised and press in.
  - **The top bar** throws a shadow. The Day, Calendar and Shelf switch is a rail with the chosen view pressed in, and your token has a coin edge.
  - **Notes** (toasts and tutorial tips) lift well off the desk.
  - **Themes:** every colour comes from the existing theme variables, so light, dark and the campaign themes all follow.
  - **Size:** the CSS size limit goes from 21 to 22 kB; this pass took it to 21.1.
- **The date stays put, the tabs scroll.** The date bar is pinned under the top bar, with the desk behind it across the full width, and the campaign tabs now scroll away with the page instead of sitting over the page and the character sheet. The character sheet sticks just below the date bar.

## [0.73.5] — 2026-12-16

- **3D dice roll across the whole screen.** The dice layer is `inset: 0` instead of the roll panel plus a 72px margin, which on a tablet left the dice barely room to tumble.
- **Dice sized to the screen.**
  - `dieScale(w, h)` in `src/ui/dice3d.ts` is the screen's short side ÷ 1250, kept between 0.42 and 1. That's about 0.72 on a 1440×900 desktop, 0.61 on a tablet in either orientation, and 0.42 on a phone.
  - `DiceTray.resize(dieScale)` sizes the physics world to the screen ÷ the scale, so the dice draw smaller while the throw still fills the screen.
- **Test:** a unit test checks that the dice get smaller with the screen and stay within those limits.

## [0.73.4] — 2026-12-16

- **3D dice stay on the table** after landing, until the player's next click, key press or scroll, or the next roll. Before, they faded 0.45s after landing.
  - Scrolling also clears them, because the dice layer is fixed to the screen and would otherwise sit over the wrong part of the page.
  - Fixed along the way: the 6s safety deadline now stops once the dice land in time. Otherwise it would have cleared dice that were still resting.
  - The dice e2e test checks that the dice are still there after 6.5s and leave on the next click.

## [0.73.3] — 2026-12-16

- **Dice styles designed for the 3D dice.** New CSS variables, read by `lookAt` in `src/ui/dice3d.ts`:
  - `--die3d-body`: a colour, or a list (each die gets one at random);
  - `--die3d-numbers`: a colour, or a list paired with the bodies;
  - `--die3d-material`: plastic, metal, wood or glass.
- **Each style has its own look:**

  | Style | Look |
  |---|---|
  | Starter | ivory with dark-brown numbers |
  | Brass-pin, Brass-button | brass metal |
  | Sea-glass | glass |
  | Hologram | cyan, violet or pink glass |
  | Tide-pearl | pearl glass |
  | Frost | ice glass |
  | Frost-silver | silver metal |
  | Candy-cane | red or white, numbers in the other colour |
  | Sealing-wax | wax red with gold numbers |
  | Acorn | walnut wood |

  - **Tint-only styles** (a campaign that arrives as data) get the tint as the body, with light or dark numbers picked for contrast (`styleAttrs`).
  - **Fallback:** without the variables, the flat die's colours are used.
  - **New test:** `pack-rewards.test.tsx` checks that every `[data-dice]` style sets hex body and number colours, number lists that match the bodies, and a known material.
- **Neutral lighting.** The library's sky and spotlight were warm yellow, which turned blues green. They're now configurable (`color_sky` / `color_ground`, a `GerdQuest:` change) and set neutral.
- **First roll without the lag.**
  - `prepareDice(where)` runs in idle time once the day page shows: it loads the code, sets up the 3D table, then draws each die shape once, unseen, in the player's look. It takes one shape per idle callback, d20 first.
  - **Reuse:** faces are cached by colour, so the real throw reuses them. `DiceTray.prepare(look, shapes)`; `warmUp(types)` now takes the shapes.
  - **Measured** in a software-rendered test browser: the first throw is on screen in about 0.7s instead of 1.8s, and later rolls in about 0.17s.

## [0.73.2] — 2026-12-16

- **3D physics dice.** A new workspace package, `packages/dice` (`@gerdquest/dice`).
  - **Origin:** a vendored copy of [dice-box-threejs](https://github.com/3d-dice/dice-box-threejs) (MIT, Frank Ali / 3D Dice), from upstream commit `6945e00`. It's also forked to [NerdyToddGerdy/dice-box-threejs](https://github.com/NerdyToddGerdy/dice-box-threejs) so the history survives upstream.
  - **API:** a small typed entry point, `src/dice.ts`.
  - **Changes to the copied code** are marked `GerdQuest:`. Some update it for three.js r187: sRGB face textures, physical light units, `PCFShadowMap`. Others are new options: `destroy`, `warmUp`, configurable settling, a playback `timeScale`, recovery after a stalled frame, capped 512px face textures, and an `onImpact` callback.
  - **Not shipped:** the upstream sounds and textures, whose license is unknown.
  - **Licenses:** the MIT notices for the copied code, three.js and cannon-es ship in `public/licenses/`.
- **The game decides every roll.**
  - **Forced results:** the throw uses the library's forced-result notation (`1d20+1d8@17,5`). It simulates the physics, then relabels the faces so the landing die shows the game's number. A d100 is thrown as a percentile die plus a d10.
  - **Saves, rerolls and tests** work as before.
- **`src/ui/dice3d.ts`:** a click-through canvas over the roll panel (plus a margin).
  - **Loading:** the dice code (three.js and cannon-es, 170 kB gzipped) is fetched while the day page is idle, outside the load budget. The service worker caches it for offline play.
  - **Colours:** each throw reads the player's dice colours (`--die-fill`, `--die-stroke`).
  - **Time limit:** a throw shows its result within 6 seconds, however slow the device or the download.
- **`RollPanel`:** hides the result (the die, sum, total and outcome band) until the dice land.
  - **New rolls only:** each seed is thrown once, so a re-render or an added modifier isn't thrown again, but a reroll is.
  - **Fallback:** without WebGL, with reduced motion, or with the new Settings → Dice → "Throw dice in 3D" off, the flat die shows at once.
- **Sound.** Thrown dice clack on each physics impact (`playClack`), and the natural 20 or 1 sound plays on landing (`playLanding`). The button no longer gives it away.
  - `DiceSound.onTable` marks rolls the 3D dice voice. Hidden randomness and added dice still use the old sound.
- **Earlier in this release:**
  - The flat die's throw time is doubled (0.73.1).
  - The game's CSS budget goes from 20 to 21 kB (20.1 now) for the dice layer.
- **Tests:**
  - `tests/dice3d.test.ts`: the notation, d100 round-trips.
  - `tests/e2e/dice3d.e2e.ts`: the throw, reduced motion, the setting.
  - `dicesound.test.ts`: `onTable`.
  - **e2e fixture:** a `dice3d` option, off by default, because software WebGL slows parallel runs.

## [0.73.1] — 2026-12-16

- **Slower dice.** The roll animations run twice as long: `die-tumble` 0.5s → 1s (the natural 20 flare and natural 1 thud now start at 0.95s, as the die lands) and the small `tumble` 0.35s → 0.7s. Reduced motion still turns them off.

## [0.73.0] — 2026-12-15

- **Home page:** the headline is now "Your tabletop adventure, every day".
- **One header everywhere.** A shared `TopBar` (`src/ui/TopBar.tsx`).
  - The desk now renders the Bookshop under its own header (`Desk.shop`). Day, Calendar and Shelf leave the shop for that view, and the Bookshop button is marked current (`aria-current="page"`).
  - The creator page gets the same header as links: `play/?view=day|calendar|shelf` (read once by the game), `play/?bookshop`, and the account with Sign out.
- **Customize → Keepsakes** in the token menu, its panel and the new-token notes.
- **Bookshop: locked books.**
  - Books on the Coming up shelf, and paid books not on sale yet, show a padlock over the cover.
  - The tip on hover and focus says how long is left ("Opens in 12 days", "Opens tomorrow"), from the new `opensIn` in `src/bookshop.ts`. The book's accessible name says the same.
  - The badge now reads just "Coming soon"; the full date stays on the counter.
- **Creator requests.**
  - A "Want to be a creator?" item in the token menu, for signed-in players without creator access. Its dialog loads lazily and checks `GET /v1/creator-requests/mine` first.
  - Studio service routes:
    - `POST /v1/creator-requests`: one per account, email from the account, optional note of up to 500 characters, at most 500 pending.
    - `GET /v1/creator-requests/mine`.
    - For admins: `GET /v1/admin/creator-requests`, and `PUT /v1/admin/creator-requests/{sub}` with `approved` or `dismissed`.
  - Requests are stored as `REQUESTS / REQ#<sub>` rows, deleted with the account and moved on an account merge.
  - The creator page's Admin tab gains **Incoming requests**. Approve grants the creators level (identity service), then clears the request. Dismiss keeps only that it was declined.
  - The Admin tab now loads on first use.
  - Privacy 2.8 and terms 1.7.
- **Admin tool, Feedback tab.**
  - Mark a message viewed (`w`), completed (`m`) or back to new (`u`), and hide completed messages (`h`).
  - The status is kept on the message itself (`status`, `statusAt`) and expires with it after 90 days.
  - A new owner script, `npm run feedback:mark`. `npm run feedback` shows each message's status and takes `--hide-completed`.
- **GitHub Pages no longer deployed.** `pages.yml` deploys only calendar.nerdygerdy.net. The old address keeps serving its last deploy (the "moved" notice) until Pages is switched off (ADR 0008 updated). CI no longer uploads a Pages artifact or takes `moved_to`.
- **Load budget:** creator page css raised to 5 kB (4.5 used); js stays 132.

## [0.72.0] — 2026-12-15

- **Creator drafts across devices.** Drafts were already stored by the studio service, per account, but four gaps could leave a draft, or its latest edits, on one device:
  - **Pending saves:** the editor waits 1.5 s after an edit before saving. It now saves at once when the page is hidden (`visibilitychange` to hidden, `pagehide`), so putting a phone away doesn't strand the edit.
  - **Stale pages:** coming back to an open draft fetches it, and shows the server's copy when its revision is newer and nothing is unsaved here. The draft list refreshes when the page comes back too.
  - **Local copies:** the local copy of unsaved edits (`gerdquest.studio.draft.<id>`) was written but never read. It now records the revision it was made on (`{ revision, pack }`). On opening, if the server is still at that revision, the edits are sent. Otherwise, as with older bare-pack copies, the writer is asked.
  - **Clashes:** a `409` used to say "Reload". Now the editor shows the other device's version and offers **Use this device's changes** (saved on top) or **Keep the saved version**.
  - Tests: four studio e2e tests (the stand-in API now answers `409` to a stale revision).

- **Opening a book fits any screen.** The two-page spread was laid out only on screens at least 1000 px wide; narrower ones swung the cover off the left edge.
  - From 700 px up, each page takes at most half the screen (`min(560px, 50vw - 20px)`) and the book slides right as it opens, so the cover lies open on screen.
  - Below 700 px there's no room beside the pages, so the cover turns away and a `TitleLeaf` (the same title page) leads the book. `Modal` gains a `lead` slot for it.

## [0.71.0] — 2026-12-14

### Changed
- **Design pass: less clunk.**
  - **Buttons** come in three weights:
    - primary (filled);
    - the default, a quiet outline on the page's own paper instead of a tan fill;
    - frameless, for the top bar's icons, the date arrows and the page toolbar (Journal, Notes, More).
  - **Desk:** only the campaign tabs stick under the top bar while reading. The date bar scrolls away, as it already did on phones, and is smaller. The sticky header drops from about 200 px to about 100 px on desktop, and the hero sheet sticks just under the tabs.
  - **Calendar:** one header row holds ‹ ›, the title, the layout switch and Today; the switch moved there from the top bar.
    - On phones the top bar no longer grows a second row in calendar mode.
    - The grid starts about 175 px higher on a phone.
    - Campaign filters are small pills.
    - The key sits under the grid.
  - **The Bookshop is two columns:** shelves on the left, the counter on the right. The owner asked: "Could the bookshop be a 2 column page? with the start on the right? The campaigns look like books. But they should be on a shelf".
    - **Shelves:** each campaign is a book standing on a wooden plank: cover art, a spine edge, the title and a badge.
      - The picked book comes forward.
      - "This season" shows the event's book face out on a stand, with a card for when it starts, how many days are left, and Play this event.
      - "Coming up" and not-yet-on-sale books open on the counter without a setup, saying when they arrive.
    - **The counter** is sticky beside the shelves: the cover, mood, tags, blurb, pages, rules and what the campaign earns. Then **Start <campaign>**: the start date, then hero or Begin, with the rules explanation folded below.
    - **Phones:** one column, with the counter below the shelves, a **Back to the shelves** link, and a sticky bar (**Pick a start date and hero**) while the counter is out of sight.
    - A shorter intro.
  - **Opening a book** (Open stories and the Bookshelf), at the owner's request:
    - The card grows out of the book that was clicked (`Modal`'s `growFrom`).
    - The front cover then swings open on its spine to the left and stays open, showing its endpaper beside the pages. On wide screens the book slides right so the spread is centred.
    - The keepsakes settle onto the page one by one.
    - The inside of the cover is a **title page**, centred like a printed book: the title, a rule, "Written by …" and "Art by …", and "GerdQuest Calendar" with the run's year at the foot. The keepsakes are on the facing page.
    - The cover sits outside the scrolling card (`Modal`'s `overlay`, in a frame that doesn't scroll), so it isn't clipped.
    - Reduced motion shows the open book at once.
  - **Page clutter:**
    - Options are outlined on the page's paper instead of tinted slabs.
    - "Not done yet" is a plain note, not a box inside the page.
    - The Chronicle is a note under the page (a top rule) instead of a second card.
  - **Open stories:** under each book, a button to that campaign's current page. It reads **Today's page**, or **Catch up: <date>** for the earliest page it still needs. It opens the Day view on that tab and date. The date comes from the engine's `startingDate` for that one run.
  - **Credits:**
    - A new optional `credits` field on campaigns: `{ role: 'writer' | 'artist', name, user? }[]`, at most 8. The optional `user` keeps the maker's studio account, ready for filtering by person later.
    - It's in the pack schema and in Bookshop listings (`LISTING_FIELDS`), shown on the title page and on the Bookshop counter.
    - Every built-in campaign credits **Nerdy Gerdy Games** as writer and artist (`HOUSE_CREDITS`).
    - The creator's Campaign section has **Written by** and **Art by** multi-selects. You can type new names, and any name already credited can be picked for the other role.
  - **Load budget:** play CSS 18.8 → 20 kB (19.5 kB used), after removing the old campaign-card rules.
  - **Tests:** the Bookshop unit test checks each campaign's rewards on the counter when it's picked (`initialId`), and that each campaign is a book on a shelf.
  - **More menu:** opens above a tutorial tip.

## [0.70.0] — 2026-12-14

### Added
- **Publishing and archiving on the creator page** (ADR 0012), for admins.
  - **Publish buttons:** each approved draft in "To review" has **Publish free on <stage>** and **Publish for sale on <stage>**. "For sale" is disabled, with the reason, when the creator said it has AI art or was never asked. Built-in campaigns say they ship with the game.
  - **Problems:** a pack the server refuses lists every problem.
  - **The other stage:** still the admin tool's (a "Publish on <other> too" note with the command).
  - **Published on <stage> table:** title, campaign id, price, published, state. Archive needs a second click, and Restore offers it again (`src/create/Published.tsx`).
- **Commerce:** `GET`/`POST /v1/admin/packs` and `POST /v1/admin/packs/{campaignId}/archive`, admin group only.
  - **Checks:** the shared `publishCampaign` checks the pack as the game would, refuses updates that move or drop pages, refuses a bundled campaign id from the page, and keeps archived campaigns archived. Failures return `422 pack_problems` with the list.
  - **Permissions:** the function gains `PutObject` on `packs/*`; it still can't delete.

### Changed
- **One publish code path:** `scripts/publish-pack.ts` and `pack-archive.ts` use the commerce service's own `publishCampaign` and `setArchived` (`lib/services/commerce/publish.ts`), so the scripts and the page publish the same way.
- **The Published list** moved to `lib/services/commerce/published.ts`; `scripts/published-data.ts` re-exports it.

### Tests
- **Infra:** commerce admin routes (admins only, publish and list, pack problems, layout and bundled-id refusals, archive, restore, a new version stays archived). The stack test allows `PutObject` and the new JWT routes.
- **Unit:** the review table's Publish buttons and the free-only rule.
- **E2E:** "an admin publishes an approved draft on this page's own stage, then archives and restores it".

## [0.69.0] — 2026-12-14

### Added
- **Admin tab on the creator page** (ADR 0012), for the admin group only.
  - **Tabs:** "Campaigns" (the draft tables) and "Admin".
  - **People table:** sortable, with columns Person, Creator, Live editor, Admin, Campaigns, In review, Approved, Last saved and Account. It includes ex-creators who still have drafts here, marked "No access".
  - **Add a person:** by email, at a level.
  - **Person details:** access checkboxes (your own Admin level is locked), "Remove from the studio" with a second click to confirm, and their campaigns.
  - Files: `src/create/AdminTab.tsx`, `adminPeople.ts`, `adminClient.ts`.
- **Campaign analytics for admins:** every campaign table gains Started, Finished, Pages played and Rating columns (`statsColumns`), over 7, 30, 90 or 365 days.
- **Identity:** `GET`/`PUT /v1/admin/studio/people` and `DELETE /v1/admin/studio/people/{sub}` (`lib/services/identity/studioPeople.ts`).
  - **Access:** admins only, and an admin can't remove their own Admin level.
  - **Account API:** now exists without Google too, with unchanged construct ids. Throttle 5/10.
- **Analytics:** `GET /v1/admin/campaigns?days=N`, on its own read-only function (`handlers/admin.ts`), behind a JWT authorizer. Posting events stays public, and the counter function stays write-only. The counting moved to `lib/services/analytics/stats.ts`; `scripts/campaign-report.ts` re-exports it.
- **Studio:** an admin's draft list carries `owner` (account id) and `campaignId`. The campaign id is the pack's id, recorded on save, or a built-in campaign's own id.

### Changed
- **`groupsOf`** moved to `lib/shared/groups.ts`, since identity and analytics use it too.
- **`DraftTable`** is now a `SortTable<T>` (`src/create/SortTable.tsx`), and `DraftColumn` is `Column<DraftSummary>`.

### Tests
- **Infra:** `test/studio-admin.test.ts` (people routes, self-lockout, stats sums and access). The analytics stack tests now check the reader and writer functions separately. New studio test for owner and campaign id.
- **Unit:** `tests/studio-admin.test.ts`.
- **E2E:** "an admin sees who made what, changes access, and reads each campaign's numbers".

## [0.68.0] — 2026-12-14

### Added
- **The Bookshop (#3).** The New Campaign screen is now the store; the owner chose the name and the layout.
  - **Shelves:** This season (in-season events), the tutorial, Campaigns, and **Coming up**: seasonal campaigns out of their month, soonest first (`comingUp` and `nextSeasonOpen` in `engine/campaign.ts`).
  - **Badges:** every card has one. Free and Owned can be started. Coming soon (paid, no checkout yet) and Opens <date> can't yet (`ShelfCard`).
  - **Earned rewards:** each card lists the looks and keepsakes the campaign earns by playing (`rewardsLine` in `src/bookshop.ts`). The page says they're never sold (docs/PRINCIPLES.md).
  - **Desk button:** now "Bookshop", with an open-book icon. It keeps its festive look in event months.
- **Public catalog: `GET /v1/catalog`** on the commerce service, with no sign-in.
  - **Contents:** every campaign that isn't archived, free and paid, cut down to `LISTING_FIELDS` (`@gerdquest/api-types/commerce`: id, title, blurb, rules, page count, chapters, season, rewards, theme). Never heroes, start items, loot or pages.
  - **Caching:** `cache-control: public, max-age=600`, and the game asks at most once per visit, so it costs about one Lambda call per visit.
  - **In the game:** listings are checked with `listingSchema` (engine `packSchema.ts`). Paid campaigns the player doesn't own show as Coming soon. Free server campaigns show "sign in to play" to signed-out players.
- **`/store/`** (new page `store/index.html`, in the sitemap) opens the game at `play/?bookshop`, which opens the Bookshop and takes `?bookshop` off the address. It's a shareable link, and the address payment providers will review.

### Changed
- **Commerce on for prod.** `.env.production` gains `VITE_COMMERCE_API_URL` (SSM `/gerdquest/prod/commerce/api-url`), so prod players get their library after sign-in, as on dev.
- **`campaignTheme`** builds on the new `cardTheme(theme)`, so listings bring their own card look.
- **In-season event titles** are `h3` under the new "This season" heading.

### Tests
- **New:** `tests/bookshop.test.tsx` (shelves by data traits, catalog checks, the screen); commerce API tests for the public catalog; the stack test allows the new public route; e2e "the store address opens the Bookshop".
- **Renamed:** the e2e tests use the Bookshop button and heading.

## [0.67.1] — 2026-12-14

### Fixed
- **Admin tool, Creators tab on a stage whose backend is behind.** Prod didn't have the new `editors` group yet, so `studio:users` failed with "ResourceNotFoundException" and the whole tab was empty.
  - A missing group is now listed as `missingGroups` and shown as "Not on prod yet: Live editor".
  - `studio:invite --editor` there says to deploy the backend first.
  - The Published table loads on its own, so if `pack:list` fails, its row says why and the rest of the tab still shows.

### Changed
- **Fewer server calls when returning to the game** (`FOCUS_SYNC_MS` in `src/App.tsx`, 30 s → 10 min). The owner doesn't want the Lambdas used more than needed.
  - Each focus sync is a full `syncAll`: list campaigns, calendar and progress, about 3 calls. Its only purpose is to pick up another device's changes.
  - This device's changes are still sent 2 s after they happen, and flushed when the tab is hidden.
  - A full sync still runs at start-up, at sign-in and when the connection comes back.

## [0.67.0] — 2026-12-14

### Added
- **Archiving published campaigns** (`npm run pack:archive -- <id> [--restore] [--stage dev|prod]`; `CatalogRow.archived`):
  - **New players:** an archived free campaign leaves the library and takes no new runs (`410 archived`).
  - **Existing players:** anyone with a run of it keeps it, marked `archived` in their library; anyone who bought a paid one keeps it and may still start it.
  - **Restoring:** nothing is deleted, so `--restore` offers it again as it was. Publishing a new version keeps it archived.
  - **The game:** `markArchived` keeps an archived free campaign out of "Start a campaign".
- **`npm run pack:list`** lists what's published on a stage, archived campaigns included (`scripts/published-data.ts`).
- **Publishing to dev, prod or both:** `npm run studio:publish -- <draftId> --stage <where the draft is> --to dev|prod|both`. Publishing to the other stage first copies the campaign's pictures to that stage's image host. The studio stack publishes its assets bucket as `/gerdquest/<stage>/studio/assets-bucket` for this. Live (built-in) drafts are refused until ADR 0011's phase 2.
- **Creator page draft tables** (`src/create/DraftTable.tsx`, `draftColumns.tsx`):
  - **The lists:** Your campaigns, Built-in campaigns, Other creators' drafts, Shared with you and To review are now tables.
  - **Sorting:** every column header sorts, and clicking it again reverses (`aria-sort`).
  - **Columns:** title, owner, status, saves, to fix, review note, last saved.
  - **To review** shows the publish commands for dev, prod and both.
- **Draft owners:** the studio records each draft's creator email (`DraftRow.ownerEmail`) when it's created, or when its creator next opens their list. Only admins see it (`DraftSummary.ownerEmail`).
- **Admin viewer, Creators tab:**
  - **People:** a column per level (Creator, Live editor, Admin).
  - **New tables:** Live campaigns; Approved, ready to publish (`p` publishes to dev, `P` to prod, which always needs a second press); and Published on the stage (`v` archives or restores; on prod, a second press).
  - **Sorting:** every table sorts by a clicked header. `studio:users -- --json` adds `live` and `ready`.
- **Load budget:** the creator page goes 127 → 132 kB js and 4 → 4.5 kB css for the tables (it measured 127.0 / 4.1). The game's own pages are unchanged.
- **Tests:**
  - `infra/cdk/test/commerce-api.test.ts` (archiving, the Published list);
  - `infra/cdk/test/studio.test.ts` (owner emails, the assets-bucket parameter);
  - `infra/cdk/test/studio-users.test.ts` (levels, live, ready);
  - `tests/paidCampaigns.test.ts` (archived campaigns not offered);
  - `tests/studio-page.test.tsx` and `tests/e2e/studio.e2e.ts` (sorting the tables).

## [0.66.0] — 2026-12-14

### Added
- **Studio access levels**, each a Cognito group including the ones before it (`studioAccess`, `STUDIO_GROUPS` and `STUDIO_GROUP_LABELS` in `packages/api-types/src/studio.ts`):
  - **Creator** (`creators`): their own campaigns, as before.
  - **Live editor** (`editors`, new): also reads, edits and sends for review the game's live campaigns (ADR 0011's built-in drafts). Can't approve.
  - **Admin** (`owners`, shown as Admin): everything. That means every draft at every stage, to read, change, share, send or delete, plus approving and sending back. The group keeps its id, so existing members keep their access with no change on prod. Live campaigns still can't be deleted by anyone (`built_in`): re-seeding is how one comes back.
- **The pieces:**
  - **Cognito:** the identity stack adds the `editors` group (precedence 15).
  - **Game:** `CREATOR_GROUPS` opens the creator page for it.
  - **API:** `DraftListResponse.liveEditor`.
  - **Creator page:** admins get an "Other creators' drafts" list to open and change. Drafts are up for review only once sent.
  - **Command line:** `npm run studio:invite -- <email> --editor | --admin` (`--owner` still works). `studio:users` lists all three levels.
  - **Admin viewer:** the Creators tab gains `e` (live editor on/off), and `o` is now "admin on/off".
- **Tests:** `infra/cdk/test/studio.test.ts` ("studio access levels"), `tests/studio-page.test.tsx`, `tests/creator-access.test.ts`.

## [0.65.0] — 2026-12-14

### Added
- **Built-in campaigns in the creator** (ADR 0011, phase 1).
  - **`npm run studio:seed -- [--stage dev|prod]`** puts every bundled campaign but the tutorial into the studio. Each becomes a draft owned by no account (`BUILT_IN_OWNER`, `DraftRow.builtIn` = the campaign id), and its current version is kept at `builtin/<id>.json` in the drafts bucket as the live copy.
  - **Re-running the seed is safe.** Unedited drafts are refreshed from the repo; edited ones are kept, and the run says if the repo changed under them (`lib/services/studio/seed.ts`).
  - **Who can do what:** only owners see them ("Built-in campaigns" on the creator page). Any owner may edit and send them, and nobody can delete them (`built_in`). They don't count against the draft limit.
  - **The guard (`builtInProblems` in `checks.ts`).** A built-in draft's checks list anything that would break saved runs: the id, first date or rules changing, a page moved or removed (`layoutProblems`), or a page, hero, ability, item, foe, craft or achievement id gone. Sending is refused until it's fixed.
  - **Nothing reaches players yet.** Publishing from the studio is phase 2.
- **Tests:** `infra/cdk/test/studio.test.ts` (seeding, access, the guard) and `tests/studio-page.test.tsx` (the list).

## [0.64.1] — 2026-12-14

### Changed
- **Play page script budget 161 → 165 kB** (`load-budget.json`). The 0.62.0 prod build measured 161.1 kB and **FE deploy · prod** failed its budget check, so the release never reached the site. Dev measures 160.9. The error screen, ordered month loading and the signed-in check used up the last headroom.

### Docs
- **ADR 0011 accepted.** The owner answered yes to all four: date-gate free campaigns, move built-in art to studio assets, keep the tutorial bundled, and write new campaigns in the creator.

## [0.64.0] — 2026-12-14

### Changed
- **Save export and import only for signed-out players.** The owner's call: signed-in players' accounts keep and sync their saves (and save codes will be retired later). `useSignedIn()` in `src/cloud/index.ts` hides:
  - Settings → Your data's Export all and Import, which now says the account keeps the saves;
  - the tab menu's Export;
  - the Bookshelf card's Export;
  - the backup reminder;
  - the empty desk's "import a save code" link.

  The domain-move carry-over (`CarriedOver`) still imports, so saves from the old address still arrive.
- **Tests:** `tests/export-signed-in.test.tsx`.

### Docs
- **ADR 0011 (proposed): the creator becomes the source of every campaign.** It plans four phases: seed the creator, publish from it, take the content out of the repo, and optionally release free campaigns by date. Player progress is kept throughout by freezing ids and page order. It is waiting for the owner's decisions.

## [0.63.0] — 2026-12-14

### Removed
- **The solo Stun rule** (`soloStun` in `Ruleset.combat`, `RoundOptions`). Under Classic rules (Verdant Accord, Ember Road, Starwake), a blow that would fell a lone foe before the final round left it on 1 health, Stunned. The owner: there's no reason a single foe can't be defeated in the first round. `resolveRound` now fells any foe a hit finishes, in every ruleset.
- The rule's page notes ("A single foe: it can only be destroyed in the final round…") are gone from those campaigns, and the authoring `boss()` helper no longer adds it. The Classic ruleset summary on the Bookshelf no longer mentions it.
- **Tests:** `tests/ruleset.test.ts` checks that a lone foe falls in round 1 under every ruleset.

## [0.62.0] — 2026-12-14

### Changed
- **At most 3 free year-round campaigns on the desk** (`FREE_YEAR_ROUND_LIMIT` in `packages/engine/src/engine/shelf.ts`). `deskFull` refuses a 4th free one ("You have 3 of 3 free year-round campaigns going. Put one on the Bookshelf to start another."), offering only the free runs to shelve. Paid campaigns (`isServerReleased`) don't count towards the three and can still fill the year-round spaces up to 5 (`DESK_LIMITS.yearRound`). The 2 monthly spaces and the tutorial are unchanged. As before, a desk already over the limit keeps every run: the limit only stops new starts and taking books down.
- **Tests:** `tests/desk-paid-limit.test.ts` (paid and free year-round spaces). The "six tabs" e2e now builds its over-the-limit desk by importing two devices' saves.

### Fixed
- **Month files apply in order** (`loadMonth` in `packages/engine/src/engine/campaign.ts`). A foe or craft is defined in the month file that first uses it, so a later month can depend on an earlier one: Halcyon's Navy Frigate is defined in one month and fought again in a later one. Months were fetched together and applied in whatever order they arrived, so the later month could be rejected ("unknown enemy craft hd_frigate"). For example, coming back to Halcyon after months away, or importing a save. Each month now waits for the one before it, and the fetches still run side by side. A regression test serves the months in reverse order.

## [0.61.1] — 2026-12-14

### Changed
- **`main` merged back into `dev`**: dependabot's #230 (merged straight into `main`) bumped `@playwright/test` 1.66.0, `@types/node` 24.19.5, `lighthouse` 13.8.0, `oxlint` 1.97.0 and `vite` 8.4.2. With this, `dev` has them too, so the next release merges cleanly. Dependabot now targets `dev` (0.61.0).

## [0.61.0] — 2026-12-14

### Added
- **Error boundary** (`src/ui/ErrorBoundary.tsx`, ADR 0009): wraps the game (`src/main.tsx`) and the campaign studio (`src/create/main.tsx`). A render error shows "Something went wrong" with the version and a Reload button instead of a blank page (styled inline, so it adds nothing to the CSS budgets), and logs where and which version to the console. Nothing is sent anywhere yet: the errors route waits on ADR 0009's approval.
- **Uptime check** (`.github/workflows/uptime.yml`, "Uptime · prod", ADR 0009): hourly, it checks the game, the landing page, the old GitHub Pages address, and the saves, identity, studio and analytics APIs, three tries each. When something is down, it opens or updates one `outage` issue, and it closes the issue when everything answers again. Scheduled runs start once this reaches `main`.
- **Outlines for June to November, for the owner's approval** (#132–#137): `longestday` (June), `regatta` (July), `heathaze` (August), `firstterm` (September), `hollowlantern` (October) and `longtable` (November, prefix `tb_` since `lt_` is February's). Each has a "Decisions for the owner" list. Only September's lessons-as-abilities and October's masks-as-abilities alternatives would need engine work.

- **ADR 0010, operating at our size** (proposed): answers #31 (security and row-level access), #32 (rate limiting), #33 (caching and CDN), #34 (scaling) and #36 (availability and recovery) from what's already built (per-user `sub` keys, per-API throttles, CloudFront with immutable assets, serverless on-demand scaling, offline-first play, prod PITR and deletion protection). Three follow-ups: a threat-model note, a non-blocking `npm audit` in CI, and a point-in-time-recovery drill.

### Changed
- **Dependabot targets `dev`** (`target-branch: dev` for npm and GitHub Actions), so dependency updates go through `dev` and a release like everything else (ADR 0006).

## [0.60.2] — 2026-12-14

### Added
- **April and May outlines for approval** (#130, #131): `packages/engine/src/content/campaigns/foolserrand/YEAR.md` (The Fool's Errand: eight swaps in four pairs, four "truth or trick" pages, bosses on 7/14/21/29, the Bloom Fair on 30; recommends renaming it "All Fools' Morning") and `ribboncourt/YEAR.md` (The Ribbon Court: favour and exposure with three rival courts, four endings including the hidden Honest Crown). Outlines only: no pages, no catalog entries, and no engine work needed.
- **ADR 0009, error tracking, logs and alerts** (#35, proposed): our own anonymous errors route on the analytics service, a React error boundary, CloudWatch alarms emailing the owner through SNS, and an hourly GitHub Actions uptime check. Sentry and CloudWatch RUM are rejected for privacy and cost.

## [0.60.1] — 2026-12-14

### Changed
- **More searchable multi-selects** in the studio: a combat day's foes and a dogfight's enemy craft (Days, `FightEditor`) and "Heroes a player can start with" (Characters; shared heroes carry a "shared hero" note) use `MultiSelect` instead of checkboxes. Starting heroes stay in the order they're listed; none picked still means the shared heroes.

## [0.60.0] — 2026-12-14

### Changed
- **Creator pages split**: the studio's navigation gains **Abilities** (`src/create/AbilitiesSection.tsx`), and "Foes and goods" becomes **Foes** (foes and, for frontier, enemy craft: `FoesSection.tsx`) and **Goods** (items: `GoodsSection.tsx`). `BestiarySection.tsx` is gone. Characters keeps heroes and the hero pick list. Removing an ability now also takes it off the heroes that had it; each ability lists the heroes holding it.
- **Searchable multi-select** (`MultiSelect` in `src/create/fields.tsx`): an ARIA combobox with chips and a filtered listbox (arrow keys, Enter, Escape, Backspace on an empty box removes the last chip). Used for a hero's abilities (instead of checkboxes) and for roll tags on Days and an ability's tags (instead of comma-typed text). Tag pickers can add new tags (Enter or comma; `tidyTag`), and offer the tags abilities look for first, then tags already on rolls (`rollTagsIn`, `Choices.rollTags`), then the common ones (`tagOptions`).
- `DICE` moved to `src/create/model.ts`.
- **Admin viewer, Campaigns tab**: a **Pages** column (`page_completed#<campaign>#…` summed per campaign, `CampaignRow.pages`, also in the text report), and campaigns with only pages in the window are listed too. A run started before the counts began (2 December 2026) or before the report's days never has a `campaign_started`, so such campaigns were missing from the tab.

### Fixed
- **The dev site sends its anonymous counts** to the dev analytics stack: `.env.development` gains `VITE_ANALYTICS_URL` (SSM `/gerdquest/dev/analytics/api-url`). Until now dev.calendar.nerdygerdy.net counted nothing, so the admin viewer's dev stage stayed at zero. `npm run dev` on localhost still sends nothing.

## [0.59.1] — 2026-12-14

### Changed
- **The old address says the game has moved** (ADR 0008): the GitHub Pages build now gets `moved_to: https://calendar.nerdygerdy.net/play/`, so `nerdytoddgerdy.github.io/gerdquest-calendar/play/` shows the "moved" notice once a visit, with a button that carries the desk's campaigns to calendar.nerdygerdy.net in the link's fragment. The calendar.nerdygerdy.net build is unchanged (no notice).
- The "moved" notice and the bring-over prompt load on demand instead of with the game (`lazyScreens`), so turning the notice on stays inside the play page's load budget (160.4 kB of 161).

## [0.59.0] — 2026-12-13

### Added
- **The site's own address, `calendar.nerdygerdy.net`** (ADR 0008): a `gerdquest-<stage>-site` stack with a free DNS-checked certificate, a private bucket behind CloudFront (origin access control, PriceClass_100, HTTP/2 and 3, TLS 1.2+), a CloudFront Function for folder addresses, security headers (HSTS, nosniff, SAMEORIGIN, referrer policy), the `calendar` A/AAAA records in the existing `nerdygerdy.net` zone, and a keyless deploy role for the stage's GitHub environment. SSM `/gerdquest/<stage>/site/{bucket,distribution-id,url}`.
- **A dev site, `dev.calendar.nerdygerdy.net`**: the same stack for dev, and a new **FE deploy · dev** workflow (`site-dev.yml`) that uploads a production build with the dev backend's settings on every merge into `dev`. Kept out of search engines (`X-Robots-Tag: noindex`, and `SITE_NOINDEX` makes robots.txt block everything).
- FE deploy job **FE · deploy prod (calendar.nerdygerdy.net)**: builds for the new address and uploads it (hashed files cached for a year, the rest revalidated), then clears CloudFront's cache. It uploads nothing until the stack's outputs are set on the `github-pages` environment.
- **Carrying campaigns over**: the old address's build can show a "moved" notice (`VITE_MOVED_TO`, off for now) that sends the desk to the new address inside the link's fragment, which never reaches a server; the new address takes it out of the address bar and asks before importing.

### Changed
- Sign-in return URLs and the APIs' allowed origins include `https://calendar.nerdygerdy.net` (prod) and `https://dev.calendar.nerdygerdy.net` (dev); the old address stays during the move.
- **Privacy page 2.7**: who serves the site now (CloudFront, no request logs kept), the old address on GitHub Pages, and how carrying campaigns over works.
- Cost guardrail: CloudFront is allowed for the site stack, as for the image host.

## [0.58.2] — 2026-12-13

### Changed
- Deploy workflows are named by what they ship: **FE deploy · prod (GitHub Pages)** (`pages.yml`, jobs "FE · test and build" and "FE · deploy prod"), **BE deploy · dev (AWS)** and **BE deploy · prod (AWS)** (`deploy-dev.yml`/`deploy-prod.yml`, jobs "BE · test <stage>" and "BE · deploy <stage>"). The CI jobs the rulesets require (lint, typecheck, test, build, e2e, infra, secrets) keep their names. `infra/cdk/README.md` follows.

## [0.58.1] — 2026-12-13

### Changed
- Studio rights confirmation, new wording: "I have the rights to publish it. It uses no characters, art, names or stories from other games, books, films or shows, even renamed, without consent." Its meaning changed (borrowed material is allowed with consent), so `RIGHTS_STATEMENT_VERSION` is now 2 and each wording is kept beside it in api-types. Drafts sent before keep `rights.version` 1. A creator page cached with version 1 is refused (`rights_not_confirmed`) until it reloads.
- AI-generated art: the rights dialog asks whether any of the campaign's pictures were made with AI (a required choice; "may be published free, but won't be sold at this time"). The submit body needs `rights.aiArt` (boolean), kept on the draft as `rights.aiArt`. `paidPublishProblem` (api-types) says why a draft can't be published as paid: AI art, or no answer (sent before this). `npm run studio:publish` refuses such a draft without `--free`, and the owners' review list marks it "free only" and shows the publish command with `--free`.
- Terms 1.6: borrowed characters, art, names or stories need their owner's consent, and a new "AI-generated art" item (free only, not sold at this time).

## [0.58.0] — 2026-12-13

### Added
- Studio: Send for review opens a rights confirmation (`src/create/RightsDialog.tsx`, a native modal `<dialog>`). The creator ticks that they own all of the campaign's content or have the rights to publish it, and that it borrows nothing from other games, books, films or shows; only then can they send it. Esc or Cancel sends nothing.
- Studio API: `POST /v1/drafts/{id}/submit` now needs the body `{ rights: { confirmed: true, version: RIGHTS_STATEMENT_VERSION } }` (`submitDraftSchema` in api-types), or answers 400 `rights_not_confirmed`. The draft row keeps `rights: { version, at }` from its latest submission; its creator and owners see it in `DraftSummary.rights`, testers don't. Bump `RIGHTS_STATEMENT_VERSION` whenever the statement's wording changes meaning.

### Deploy
- A creator page cached from before this release sends no confirmation and gets "confirm you own this campaign's content…" until it reloads.

## [0.57.1] — 2026-12-13

### Fixed
- The dev and prod backend deploys now also run when `packages/engine/**` changes (not `packages/engine/package.json` alone, which every version bump touches). The Lambdas bundle the engine: studio pack checks (`studio/checks.ts`), the saves merge and commerce packs. Pack format 5 (#217, #218) changed only the engine, so the dev studio kept checking drafts against format 4 until a deploy; merging this redeploys dev, since it edits `deploy-dev.yml`.

## [0.57.0] — 2026-12-13

### Added
- Pack format 5 (still unreleased on prod, so no new format number): a page picture's `image.frame`, the scene box's shape: `"wide"` (16:9), `"square"` or `"tall"` (3:4); without one, the classic 2:1. One fixed shape suited no set of real campaign pictures (a sample of 32 was 14 wide, 6 about square, 12 tall: every single shape showed about two thirds of the average picture; three shapes show nine tenths). `FRAME_RATIOS`/`frameRatio` in `ui/imageUrl.ts`; `formatFiveProblems` covers both fields.
- Game: a framed picture's `.scene` becomes `.scene-framed` (`aspect-ratio: var(--frame)`, at most 400px tall, centred), and the actors' SVG switches to `xMidYMax meet` so they stand whole along the bottom. A picture that can't load falls back to the drawn art in the 2:1 box.
- Studio: an upload measures the picture (`createImageBitmap`) and starts it in `bestFrame` (`create/dayLayout.ts`, the closest shape by log ratio); Picture → Framing has a "Shape of the game's view" choice marking the best fit; the preview, the whole-picture view box and the framing helpers (`visibleBox`, `framingAxes`, `focusAt`, which now take the box's shape) follow the chosen frame.

## [0.56.0] — 2026-12-13

### Added
- Pack format 5: a page picture's `image.focus` (`{x, y}`, 0-100), the point the scene's 2:1 crop (`object-fit: cover`) keeps in view; the game sets it as `object-position` (`focusPosition` in `ui/imageUrl.ts`). Only page images take it (`PageImage`); `formatFiveProblems` asks for `packFormat` 5. An older app asks players to update instead of failing.
- Studio, Days: a tab per month (`monthTabs` in `create/dayLayout.ts`; arrow keys move between them), days laid out under their weekdays (Monday first, so a weekend page fills Saturday and Sunday), each day's picture behind its tile at its framing, and a week a row on phones too.
- Studio, Picture → Framing: the whole picture with the game's view boxed; nudge it (show more of the left/right/top/bottom), slide it, or click the whole picture where the view should be. Only the direction that can move is offered (a picture wider than 2:1 moves sideways, a taller one up and down). A replaced picture starts centred again.

### Deploy
- The studio backend must deploy before a framed draft saves without a "needs format 5" problem (its checks come from the engine it was built with).

## [0.55.0] — 2026-12-13

### Added
- Studio testers: a draft's creator (or an owner) shares it by email address in the new **Testers** section (`PUT /v1/drafts/{id}/testers`, at most `MAX_TESTERS_PER_DRAFT` = 20, stored lower case on the draft row as `testers`; sharing never bumps the revision, so it never undoes a review). Anyone signed in may now call `GET /v1/drafts` and `GET /v1/drafts/{id}`: the studio learns the caller's own verified email with Cognito `GetUser` on their own access token (no IAM access to identity's pool, ADR 0005; remembered 5 minutes per warm Lambda) and shows drafts shared with it as `shared: true`, read-only, without the review note or the other testers. Everything else still needs the `creators` or `owners` group. `DraftListResponse.creator` says whether the caller may write drafts; the creator page shows "Shared with you", and the invite-only notice only when there's nothing shared either. `DELETE /v1/me` also takes the caller's address off every draft shared with it.
- Play-test in the real game: the creator page frames the game page itself (`play/?playtest`, no new build entry, so the game's download doesn't grow) and runs its `App` with the draft registered as `studio-playtest` and a run started on the campaign's weekday this week. `src/playtestGate.ts`, the game page's first import, acts only inside a frame with `?playtest`: it swaps `localStorage`/`sessionStorage` for in-memory ones, and sets the play-test flag (`src/playtestMode.ts`) that turns off cloud config, analytics and feedback; "today" follows the creator's day picker (`useToday` listens). Phone, tablet and desktop frame sizes; the hero and Start over reload the frame. The worker play-test (`playtest.worker.ts`) is gone.
- Campaign JSON editor (`src/create/JsonEditor.tsx`, CodeMirror 6, lazy-loaded so the creator page's first load doesn't grow): line numbers, highlighting, folding, bracket matching, JSON lint, find and replace, and a touch toolbar (`{ } [ ] " : ,`, indent, undo/redo, format, next error, wrap, full screen) whose buttons keep the editor's focus. It holds the draft's JSON; paste over it or open a file, then apply (the same replace as before). Pack problems show right under it and are marked in it (`jsonLocate.ts` places "pages.3.x: …", "page 4 (id): …" and "hero/member/achievement <id>: …" in the text): the server's list for the draft, or, for unapplied edits, the engine's checks run in `packCheck.worker.ts` half a second after typing stops (the worker holds the content catalog, which the creator page doesn't load). Each one jumps to its line; the toolbar's Next problem steps through them.
- Admin TUI: each stage has its own colour (dev green, prod red; amber kept for a future staging stage) on the header and a frame round the screen, with the stage in the title. `s` steps through `STAGES`; a new stage is one entry there and one in `STAGE_LOOKS`.

### Fixed
- Creator page on a phone: the editor column could grow wider than the screen (`minmax(0, 1fr)`).

## [0.54.3] — 2026-12-12

### Added
- Token (avatar) menu: a **Creator page** item (`../create/`, above Sign out) when the signed-in account has creator access: the `creators` or `owners` Cognito group in the access token (`groupsInToken`, `hasCreatorAccess`, `signedInCreator` in `cloud/auth.ts`), and the build has a studio API. It's only a link: the studio API still checks access itself. A new invite shows once the token renews (within the hour) or at the next sign-in. `AccountView` gains `creator`.

## [0.54.2] — 2026-12-12

### Fixed
- Hero sheet: the Equip button was disabled without a word when gear couldn't change (classic rules allow it only on a rest day after resting; others also on the page the gear was gained). The new engine `gearLockReason(s)` explains it: finish the roll, not during a fight, rest first, or the ruleset's rule plus the next rest day. It shows under Gear when the pack holds gear, and as the Equip button's tooltip.

## [0.54.1] — 2026-12-12

### Added
- Studio: **Roll tags** on a skill check (`check.tags`), so an always-on ability with a matching tag adds its bonus to that roll (e.g. `lockpick`). The hint lists the tags this campaign's abilities look for, or the common built-in ones (`COMMON_ROLL_TAGS`); the ability Tags hint points back to it.

### Fixed
- Studio tag boxes (ability tags, campaign tags) rewrote their text from the parsed list on every keystroke, so a typed comma vanished and a second tag couldn't be started. A shared `Tags` field keeps the text as typed and only re-reads it when the tags change from outside (e.g. a JSON replace); `parseTags` also drops repeats.

## [0.54.0] — 2026-12-12

### Added
- **Campaign template** (`src/create/campaign-template.json`): a valid format-4 pack with a story day (choice plus a roll with bands), a fight, a shop, a map choice, an explore day with hidden finds, a weekend rest page, an ending, and a hero, foe, item and achievement of its own, all placeholder text. `tests/campaign-template.test.tsx` keeps it valid, covering every studio day kind, and round-tripping through the studio unchanged.
- **Studio "Campaign JSON" section**: download the template or the draft as JSON; replace the draft with pasted JSON or a file (behind a "replace everything" tick), or start over from the template with every `my-campaign` id renamed after the draft's title (`templateFor`). `packFromJson` checks only the shape; the server's checks list the rest after the save.
- `docs/campaign-format.md`: the short guide to the pack format (campaign fields, day kinds, steps, options, effects).

## [0.53.2] — 2026-12-12

### Fixed
- Studio: the "Saturday and Sunday share one page" checkbox switched itself back off on a draft whose days didn't reach a Saturday yet, because the setting was read back from the pages' `span`s. Packs now keep the choice in an optional top-level `weekendPages` (part of pack format 4, with map choices); `datingOf` reads it, falling back to the spans for older drafts, and days added later follow it.
- Studio: hero stats stopped at −2 (and +6). They are d20 roll bonuses, so the editor now allows −5 to +10 and says so in a hint.

## [0.53.1] — 2026-12-12

### Added
- **Admin viewer** (`npm run admin:tui`; `analytics:tui` still works): the analytics viewer is now the owner's admin tool, with a **Creators tab** (key 7) listing everyone with campaign-studio access on the stage, their roles, draft counts (in review, approved), last save, account state and draft titles. `a` invites an email as a creator; `c` / `o` switch the highlighted person's creator / owner role; `x` removes both. Prod changes need the same key pressed again within 10 seconds on the same person.
- `npm run studio:users [-- --stage prod] [--json]`: the same list from the command line (Cognito `creators` and `owners` groups plus the studio table; read-only), built from the pure `scripts/studio-users-data.ts`.
- `npm run studio:invite -- … --json` prints one JSON line, for the viewer.

## [0.53.0] — 2026-12-12

### Added
- **Map choices** (pack format 4): an option can have a spot on the page's picture (`Option.at`, percent from the left and top). The game draws a pin for each shown option with a spot (`src/ui/mapPlaces.ts`): its letter in a pick-one step, otherwise the step's number. A pin follows the option's button exactly, for shown, locked and chosen; once a step is picked only the chosen place stays, marked visited. Pins are a mouse shortcut, skipped by keyboards and screen readers, which use the buttons.
- Studio: "Put it on the map" on every option (left and top in percent), and the page picture's "Clicking the picture places" picker, to place a map choice (or a hidden find on explore days) by clicking.

### Changed
- `PACK_FORMAT` is 4. Studio drafts are saved in the newest format, so a draft started earlier can use map choices.

## [0.52.1] — 2026-12-12

### Changed
- `.env.production` sets the prod `VITE_FEEDBACK_URL`, `VITE_STUDIO_API_URL` and `VITE_ASSETS_URL` (from the 0.52.0 prod deploy), so the live feedback form sends, the creator page connects, and uploaded pictures load.

## [0.52.0] — 2026-12-12

### Added
- **Hero and foe pictures** (pack format 3): `HeroDef.image` and `EnemyDef.image`, the same `{ key, alt }` shape as `Day.image`. The studio uploads them from the hero and foe editors (WebP, at most 800 px on the long side); the game's `Portrait` and `SceneActor` show them ahead of imported and drawn art, and fall back to those when the picture can't load or there is no image host. The studio API counts a hero or foe picture that wasn't uploaded as a problem, like a page image.

### Changed
- The studio's upload code is shared (`src/create/useUpload.ts`) between page pictures and portraits.

## [0.51.0] — 2026-12-12

### Added
- **Campaign studio page** (`create/`, ADR 0007), for invited creators only (Cognito `creators` group; owners also review). Sections: campaign (title, rules, start weekday, year, weekend pages, card look), characters (heroes and abilities), foes and goods, days (a calendar on real weekdays; per day: text, uploaded picture resized to WebP in the browser, fallback background, and the action: story/choice with trait checks, combat, dogfight, shop, rest, or explore with finds placed on the picture), achievements with their unlock point, and check and send. Drafts save as you type with revision checks and a copy in the browser.
- **Play-test** in a Web Worker with the real engine, from day 1 with every day open; never saved to the desk.
- **Owner review** on the same page: read and play-test a sent draft, approve, or send it back with a note.
- Deleting an account also deletes its studio drafts (`DELETE /v1/me` on the studio API).
- Load budget for `create/index.html`; e2e tests for the studio (`tests/e2e/studio.e2e.ts`) against a stand-in API.

### Changed
- **Privacy page 2.5**: a section on making campaigns (what is kept for creators; uploaded pictures are public by address and not deleted with drafts; drafts go with the account; CloudFront).
- **Terms 1.5**: creator terms (own work only, a non-exclusive licence to publish, payment only by written agreement, no selling inside a campaign, pictures public once uploaded, review is up to us).

## [0.50.1] — 2026-12-12

### Changed
- `.env.development` sets `VITE_STUDIO_API_URL` and `VITE_ASSETS_URL` to the dev studio service (`gerdquest-dev-studio`, SSM `/gerdquest/dev/studio/api-url` and `/assets-url`), so `npm run dev` reaches the studio API and shows uploaded page images. Production builds don't read this file; the prod values follow once the studio is deployed to prod.

## [0.50.0] — 2026-12-12

The campaign studio's engine support and backend (ADR 0007).

### Added
- Pack format 3 (`PACK_FORMAT = 3`), the engine side of the campaign studio:
  - `Day.image` (`{ key, alt }`): a picture uploaded for a page. `key` must be a content-hashed `img/<sha256>.webp` (`IMAGE_KEY`, `engine/images.ts`), so a pack can never point at an outside URL, and `alt` text is required. The app joins the key to `VITE_ASSETS_URL` (`src/ui/imageUrl.ts`). `Scene` shows the picture under the actors, and falls back to the drawn `scene` when there is no assets host or the image fails to load (e.g. offline). No assets host is set yet, so every page still shows its drawn scene.
  - `CampaignEntry.achievements` (`PackAchievement[]`): achievements as data, unlocked by a page completed, a story flag (including `won:<pageId>`), a legacy mark, finishing, N pages played or N fights won. `packAchievements()` (`engine/achievements.ts`) puts them on the shelf as `<campaignId>:<id>`, shown with their campaign like the finish achievement.
  - The pack schema checks that every achievement can be unlocked (its page, flag or legacy mark exists in the pack; counts fit) and that a pack using images or achievements declares `packFormat: 3`, so an older app asks players to update instead of rejecting a field.
- Tests: `tests/pack-achievements.test.ts` (a test-only pack built from the tutorial's pages), a scene fallback case, and a style rule in `tests/campaigns/every-campaign.test.ts`: each campaign's data achievements are earned in some greedy run.
- Studio service (`gerdquest-<stage>-studio`, ADR 0007), the backend of the campaign creator: a table, a private drafts bucket, a private assets bucket behind CloudFront (origin access control, PriceClass_100) for page images, one Lambda and a JWT HTTP API for invited creators: `GET/POST /v1/drafts`, `GET/PUT/DELETE /v1/drafts/{id}`, `POST /v1/drafts/{id}/submit|approve|return`, `PUT /v1/images/{hash}`, `DELETE /v1/me`, public `/v1/health`. Saving stores the engine's pack problems instead of failing; submitting needs none; an owner approves or sends back with a note; any later save puts it back to draft. Saves from an older revision get 409. Images must be WebP, at most 1 MB, and match their SHA-256 name; the function can add images but never read or delete them. An `AccountsMerged` subscriber moves drafts. Shapes in `@gerdquest/api-types/studio`; URLs in SSM `/gerdquest/<stage>/studio/api-url` and `/assets-url`.
- Identity: Cognito groups `creators` and `owners`, and the creator page (`/create/`) as a sign-in and sign-out address.
- Owner tools: `npm run studio:invite -- <email> [--owner] [--remove]` and `npm run studio:publish -- <draftId> [--free]` (publishes an approved draft like `pack:upload`). `pack:upload` and `pack:grant` now share that code (`infra/cdk/scripts/publish-pack.ts`, `cognito-user.ts`).
- ADR 0007 (campaign studio); infra README section "The campaign studio".

### Changed
- Cost guardrail: CloudFront is still banned everywhere except the studio's image host (a distribution and its origin access control): pay per request, no fixed monthly cost.

## [0.49.3] — 2026-12-12

### Added
- Analytics viewer (`npm run analytics:tui`): a Feedback tab (key 6) listing feedback-form messages from `npm run feedback -- --json` for the current stage, newest first: when, kind, version, reply status (anonymous / email · OK to reach out / email · don't reach out) and the first line. The highlighted message shows in full below. k cycles all / idea / problem / other, s and d reload it for the other stage or day range (capped at the 90-day retention), and days that hit the daily cap are flagged. It loads only when opened. The three `npm` runners now share one `run_json` helper.

### Changed
- ADR 0006: PRs into `dev` merge as soon as CI is green, with no approval step. Release PRs into `main` still need the owner's approval.

## [0.49.2] — 2026-12-12

### Changed
- `.env.development` sets `VITE_FEEDBACK_URL` to the dev feedback service (`gerdquest-dev-feedback`, SSM `/gerdquest/dev/feedback/api-url`), so `npm run dev` can send feedback to the dev DynamoDB table. Production builds don't read this file; the prod URL follows after the release to `main` and the prod deploy.

## [0.49.1] — 2026-12-12

### Fixed
- Dev backend deploy failed on the platform stack: changing the budget alert email makes CloudFormation replace `AWS::Budgets::Budget`, and the replacement's fixed name `gerdquest-dev-monthly` hit `AlreadyExists`. The name now ends in an 8-character hash of `budgetEmail` (`gerdquest-dev-monthly-5ac82934`), so a new email gives a new budget before the old one is removed. `npm run costs` finds the budget by its `gerdquest-dev-monthly` prefix.

## [0.49.0] — 2026-12-12

### Added
- Campaign ratings: a 1–5 star radio group (`StarRating`) on the closing card of a finished run. New `RATE` action and `GameState.rating`; only a finished run can be rated, and a shelved book keeps its stars (books are read-only). The Bookshelf book card shows the rating.
- New anonymous analytics event `campaign_rated` (`campaign`, `stars` 1–5; counter `campaign_rated#<id>#<stars>`), sent from `progressEvents` the first time a run is rated. Changing the stars later sends nothing. The owner's campaign report and the analytics viewer show the mean stars and how many ratings each campaign has. The privacy page lists the new count (version 2.4; terms move to 1.4 to keep the same date).
- Feedback service (`gerdquest-<stage>-feedback` stack, ADR 0005): public `POST /v1/feedback` (`packages/api-types/src/feedback.ts`) storing kind, message (≤1000 chars), app version and, only when the player ticks "Include my email", an email and an "OK to reach out" flag. No IP, user agent or account id. 90-day TTL, no PITR. Anti-flood: 1 rps / burst 5 throttle, site-origin check, 4 KB body limit, strict schema, a hidden honeypot field and a 3 s minimum fill time (dropped with a 204), and a 200-a-day cap for the whole form (429). Owner reads messages with `npm run feedback`.
- Settings → Feedback form (`src/ui/FeedbackForm.tsx`): kind, message, "Include my email" (prefilled with the signed-in email) and then "OK to reach out to me about this", with the promise that nothing is shared before and after sending. Feedback stays in the game and never goes by email: no `mailto:` fallback, even when sending fails, and builds without `VITE_FEEDBACK_URL` show the form with sending turned off ("Sending opens soon"); the URL goes in `.env.*` in a follow-up PR once the stack is deployed (see `infra/cdk/README.md`).
- Temporary top-bar Feedback button (speech-bubble icon, before New campaign) opens the same content in its own panel (`src/ui/Feedback.tsx`: `FeedbackBody`, shared with Settings, and `FeedbackPanel`, lazy-loaded). Remove it later by deleting the button and the `'feedback'` panel in `src/ui/Desk.tsx`.
- The site's one contact address is now gerdquestcalendar@gmail.com everywhere: page footers, the privacy and terms Contact sections, Settings → Feedback, and the AWS budget alert subscriber (`budgetEmail` default in `infra/cdk/lib/shared/config.ts`, applied on the next backend deploy).

### Changed
- Branching (ADR 0006, supersedes ADR 0001 §1): feature PRs now target a long-lived `dev` branch, whose merges deploy the dev backend; a release PR merges `dev` into `main` (merge commit), which publishes the site and starts the prod deploy (owner approval). `deploy-prod.yml` now runs on a push to `main` with a backend change instead of chaining off dev. Both deploys write each stack's public `ApiUrl` to the run summary (`.github/scripts/api-urls-summary.sh`); the feedback stack gains an `ApiUrl` output.
- Privacy page: a "Feedback and star ratings" section (what the form stores, email only if included, never shared, deleted after 90 days, the bot checks, and email as an alternative), Google added under Third parties, and the Google sign-in paragraph now describes the live sign-in (#120) instead of saying it is not offered.

## [0.48.1] — 2026-12-10

### Fixed
- The page paper chosen in Customize never showed on the day page: the tear-off sheet rule (`.day:not(.notice)`) set its own ruled background over `--paper` / `--paper-art`. It now uses the chosen paper and keeps the ruled sheet as the fallback. New e2e case in `tests/e2e/looks.e2e.ts`.
- The “Last time” recap was missing after most pages in every campaign: `recapFor` only matched journal lines that equal an authored outcome, but check results are logged as `<option>: You rolled N. <text>` (or a natural 1). It now strips that prefix, and when the hero fell mid-fight (no win/lose line is logged) it uses the page's `won:`/`lost:` flag. New style rule in `tests/campaigns/every-campaign.test.ts` checks every campaign.

## [0.48.0] — 2026-12-10

An AWS cost page for the owner.

### Added
- **`npm run costs`** (`infra/cdk/scripts/cost-report.ts`, tallied by the pure `cost-data.ts`) shows the account's AWS spend:
  - this month so far, AWS's forecast for the month, and the `gerdquest-dev-monthly` budget;
  - last month;
  - spend by service, by day, and by `stage` tag.

  It reads Cost Explorer (`GetCostAndUsage` grouped by service and the `stage` tag, and `GetCostForecast`) and Budgets, with the owner's own sign-in. Cost Explorer bills $0.01 a request and this makes two, so a result is cached for 6 hours in `~/.cache/gerdquest/costs.json` (`--fresh`, `--max-age-hours`). `--json` gives the same data as JSON.
- **A Costs tab in the analytics viewer** (`npm run analytics:tui`). Press 5 for it: it loads the first time it's opened, from the cache when it can, and `f` fetches now.
- Every stack is tagged `stage=<dev|prod>`, so Cost Explorer can split the shared account. To turn on the split, activate the `stage` tag once in Billing → Cost allocation tags (it applies from then on).

### Tests
- `test/costs.test.ts`: the month, service, day and stage tally, no stage split while the tag is inactive, month boundaries, and every tagged resource carrying its stage.

## [0.47.1] — 2026-12-10

### Changed
- `.env.production` gets `VITE_IDENTITY_API_URL` (the prod identity stack's `ApiUrl`), so the live site offers Settings → Account → **Link Google**. Google sign-in and linking by matching email were already live on prod from 0.47.0's deploy.

## [0.47.0] — 2026-12-10

Google sign-in (#120, part of #2), with account linking and a real sign-out.

### Added
- **Joining Google and email accounts, without losing a campaign** (ADR 0004 "Account linking", which replaces "no silent linking").
  - The identity stack, with Google on, adds a pre sign-up trigger (`identity/linking.ts`, `handlers/pre-sign-up.ts`).
    - When Google gives a verified address that exactly one confirmed email account already uses, the trigger runs `AdminLinkProviderForUser` before a second user exists. It then stops that sign-in with `ACCOUNT_LINKED_MARKER`, and the game signs in once more.
    - It refuses an email sign-up for an address that already signs in with Google.
    - Google's `email_verified` is now mapped.
  - The account API, `POST /v1/account/link` (`@gerdquest/api-types/account`), proves the other account with its access token (Cognito `GetUser`). Only a Google-only user and a confirmed email account can be joined. It publishes `AccountsMerged {from, to}`, then deletes the Google user and links Google to the email account. If publishing fails, neither account is touched.
  - Saves and commerce each subscribe to `AccountsMerged`, through the new `shared/subscribe.ts` (their own rule, a day of retries, a dead-letter queue). Both merges can safely run again.
    - `savesRepository.mergeUser`: runs are a union. Where both accounts hold the same run, the one further along stays (finished, then `dayIndex`, then the newer save). It gets a new rev so devices pull it. Progress goes through the engine's `mergeProgress`, calendar notes are a union by id, and settings stay with the account that remains.
    - `commerceRepository.mergeUser`: entitlements and runs are a union, past `MAX_RUNS_PER_CAMPAIGN`.
  - Client:
    - `src/cloud/link.ts` and Settings → Account → **Link Google** / **Link email account**. It needs `VITE_IDENTITY_API_URL` (README, "Google sign-in").
    - `signIn` takes `provider` and `purpose: 'link'` (a link sign-in keeps the session).
    - It retries after the trigger's link, and shows the result as a toast.
  - A desk over its limits after a merge keeps every run; the limits only stop new ones.

### Changed
- **The Google sign-in secret never passes through CloudFormation or SSM.**
  - The identity stack creates the Google provider with a placeholder secret (`GOOGLE_SECRET_PLACEHOLDER`).
  - After `cdk deploy`, `deploy-dev.yml` and `deploy-prod.yml` run `.github/scripts/set-google-secret.sh` under the new `gerdquest-<stage>-google-secret` role (OIDC from that stage's environment only, `cognito-idp:UpdateIdentityProvider` on that stage's pool only). The script reads the GitHub environment secret `GOOGLE_CLIENT_SECRET` and the pool id from the new `UserPoolId` output.
  - The README has the owner's Google console and GitHub steps.
- **Signing out goes through Cognito's `/logout`** and comes back to the game, so the next sign-in shows the sign-in page. Before, Cognito's own session signed the player straight back in to the same account.

## [0.46.0] — 2026-12-09

### Changed
- Tablets now get the hero dock too. The dock's breakpoint (CSS in `App.css`, `PHONE` in `HeroDock.tsx`) moves from 600px to 860px, which is where the layout drops to one column. Between 601px and 860px the bar's stats keep a phone-width span (560px) in the middle, and the opened sheet is capped at 640px.

### Tests
- `dock.e2e.ts` adds a tablet case (820×1180): the bar sits on the bottom edge across the full width and opens to the sheet.

## [0.45.0] — 2026-12-09

The March campaign, The Bottled Wind (#129).

### Added
- `bottledwind`: a seasonal campaign of 31 pages, March 1–31 (`season: { month: 3, label: 'March event' }`), startable until April 7. Content ids use the prefix `mw_`. Bosses are on pages 7, 14, 20 (the equinox) and 30, and page 31 is an epilogue. Rests are on 6, 13, 19 and 27, with level-ups on 13 and 19. `enemyHealth` is 1.0 (see `docs/balance/REPORT.md`). The outline and its approval are in `campaigns/bottledwind/YEAR.md`.
- Seven jars: each wind sets `mw_wind_<wind>`. The jars are in three pairs plus the Kite Jar, chained like February's letters (`mw_pair<n>_all`). Page 30 reads them before the fight, and page 31 reads them for the festival. A successful plea on page 30 frees any wind still corked.
- The `reroll` item kind, `{ kind: 'reroll', carry }`, a carried luck token. `USE_ITEM` rerolls a pending d20. `BUY` refuses one past `carry`, and an `item` effect stops at it. It appears in the roll panel, `itemEffect`, the pack schema and the sim policy (use and buy). The first one is the Lucky Button.
- `PACK_FORMAT` is now 2 because of the new item kind, and `bottledwind` declares `packFormat: 2`.
- Scene art and theme in `src/ui/scenes/bottledwind.tsx` and `.css` (ten scenes, Kite-paper, Bunting edge, Brass-button dice). Also portraits for the four heroes and four bosses, the `corked-jar` emblem, a kite festive mark, and the `festive-bottledwind` button.
- Achievements: `mw-every-page`, `mw-winds` (all seven winds freed) and `mw-back-next-year`. The finish achievement comes from the catalog data.

### Tests
- `tests/reroll-items.test.ts` covers every campaign with a `reroll` item: pack format 2, start count within `carry`, rerolling a pending check, no use without a roll, the shop and gift caps.
- The seasonal style suite now lets the third boss fall on page 20 or 21, still after a rest.

## [0.44.0] — 2026-12-08

### Changed
- Sync errors say what failed: `describeSyncError(e, step)` in `src/cloud/sync.ts` names the step (campaigns, calendar notes, progress) and the cause: offline, the sign-in service (new `SignInError` from `tokenRequest`), a save-server 5xx, a refusal (status and error code), or a bug (its name and message, cut to 120 characters). It replaces the catch-all "Sync hit a problem. Try again."

### Fixed
- Offline from the first visit: packs the game loaded before the new service worker took over were never cached, so a campaign started on a first visit could fail to open offline. On the first `controllerchange`, `src/offline.ts` observes resource timing (buffered) and fetches every pack loaded without the worker (`workerStart` 0) again through it. This was the cause of the flaky `offline` e2e spec (7 failures in 32 runs before, none in 112 after).

### Tests
- Unit: `describeSyncError` for each cause, the step a failing sync names (`cloud-sync`); `packsFetched` (`offline-packs`).
- e2e: `offline` waits until every pack the page loaded is in the worker's cache, not just one.

## [0.43.0] — 2026-12-08

Design fixes from the 0.36.1 review (#170–#181), an analytics opt-out, and sign-out clears the desk.

### Added
- Settings → Privacy: "Don't count my play" stores `gerdquest.analytics.optOut` in local storage; `track` and `trackVisit` check it at send time. Where counts are already off (dev, localhost, DNT, GPC, no endpoint) Settings says so instead. The privacy page mentions the switch.
- Sign-out removes the account's campaigns, calendar notes and progress from the device (`src/cloud/forgetDesk.ts`) and reloads. It runs a full sync first; if that doesn't finish idle, `account.signOut` returns `'unsynced'` and the token menu asks before signing out with `force`. A marker key repeats the clearing as the next page starts, in case a save lands before the reload. Preferences stay. The privacy page says so.
- `MoreMenu` (Export, Put it on the shelf, Delete) on the page-action row; Delete is styled as destructive (#176).

### Changed
- Toasts are held while a tutorial tip or a roll panel is on screen, and sit bottom-right over the hero sheet at 861 px and wider (#170, #171). `src/ui/overlayState.ts`.
- The tutorial tip sits below the date bar's hint line and hides while Notes, the Journal, the token menu or a dialog is open (#172).
- New campaign: choosing a campaign scrolls to and focuses its details; cards wrap 3 over 2 on desktop; the portrait is centred; one back control; `blurbOf` drops the trailing "Classic/Modern rules." sentence the footer already gives (#173, #175).
- Hero confirm wording comes from the campaign's hero setup (`heroTenure`): prologue, weekly hand-offs, practice week or whole run (#174).
- Ability uses read "Once per rest · 1 left", with the pips decorative (#177).
- One stat vocabulary (`STAT_LABEL`, `TRAIT_ABBR` in `format.ts`): Health, Attack, Defense, Damage; traits as `<abbr>` (#178).
- Compact date range on narrow screens (`formatCompactSpan`) (#179).
- The landing card fills in today's date with a tiny inline script; the static text stays as the no-JS fallback (#180).
- A global `prefers-reduced-motion` backstop in `src/index.css` and `public/landing.css` (#181).

### Fixed
- Sync failed with "Sync hit a problem" (`TypeError: b.looks is not iterable`) when the cloud's progress record was written before `looks` existed: `syncProgress` now runs the cloud record through `sanitizeProgress` before `mergeProgress`, and the merged record is written back in the current shape.

### Tests
- Unit: `cloud-sync` (an old cloud progress record merges), `forget-desk` (sign-out clearing), `analytics` opt-out, `toast-hold`, `newCampaignBlurb`, `confirmhero` (by campaign style), `format-compact-span`, `reduced-motion` (stylesheet coverage).
- e2e: `reduced-motion.e2e.ts` (no long or endless animations with reduced motion), the landing date in `site.e2e.ts`; `backup` and `shelf` use the More menu.

## [0.42.0] — 2026-12-08

### Fixed
- `/play/` now has Open Graph and Twitter card tags (title, a description of the game, and `og.png`). Before, a shared link showed the "your desk" title and description written for someone already playing.
- The landing page's descriptions no longer say "five campaigns". They describe the game and the kinds of campaign it has instead.

### Tests
- `tests/share-card.test.ts`: the landing and `/play/` pages each have a share card that says what the game is, and never give a campaign count.

## [0.41.0] — 2026-12-08

### Changed
- After Accept result, the step's result is brought into view and focused, so screen readers read it. The page scrolls to centre it only if it isn't already fully on screen, and jumps instead of gliding when reduced motion is on.
- The same happens for the fight result when a combat or ship battle ends.
- Results already on a page when it opens don't scroll. The helpers are in `src/ui/reveal.ts`.

### Tests
- New `reveal.e2e.ts` (phone-sized): a roll's result and a fight's result end up focused and fully in view.
- One shared `finishPage` e2e helper, which now also plays hero hand-offs and fights, plus a new `turnPage` helper. The tutorial spec no longer keeps its own copy.

## [0.40.0] — 2026-12-08

### Changed
- A step's result is now the high point of the page. The story text is set in the display serif at 1.35rem, and the roll ("You rolled 14.", or a natural 1 in red) is a small label above it. The new `StepResult` component lives in `DayView.tsx`.
- "Page complete" is now a quiet footer: a small green line and muted text, with no box. The next-page button is unchanged. "Not done yet" keeps its box.

## [0.39.0] — 2026-12-08

### Added
- `npm run analytics:tui`: a Textual (terminal) viewer for the owner's analytics report (`tools/analytics-tui/`). It shows headline totals, a daily trend, and tabs for days, campaigns, heroes and a filterable list of raw counters. Keys: `r` refreshes, `s` switches dev and prod, `d` cycles through 7, 14, 30 and 90 days. It runs through `pipx`, which installs Textual on its own. `--file` opens a saved report without AWS, and an expired AWS sign-in shows the `aws sso login` command to run.
- `npm run analytics -- --json`: the same report as JSON, which is what the viewer reads, so the numbers are tallied in one place only (`infra/cdk/scripts/report-data.ts`).

### Changed
- The analytics report script uses the shared `queryAll`.

## [0.38.0] — 2026-12-07

### Fixed
- Hero stats use a true minus sign on every screen; the hero picker no longer shows "+-1" for a negative stat.

### Changed
- The hero picker's damage chip reads "Damage dN", matching the preview and confirm step.
- DRY pass across the codebase, with no change to content or saves:
  - Campaign authoring kit (`packages/engine/src/content/authoring/`): shared effects, page builders, `datePages`/`dateMonth` daters and `with_`. Every campaign's page data is byte-identical.
  - Scene drawing kit (`src/ui/scenes/kit.tsx`) and one star field in `Scene.tsx`. Every scene renders identical SVG.
  - `HeroCard` and `formatSigned` shared by the hero preview, picker and confirm step.
  - `src/storage.ts` wraps every localStorage read and write; `changelog.ts` no longer duplicates the "seen" helpers.
  - One signed-in request helper and one `ApiError` for the saves and commerce clients.
  - Backend: shared Lambda HTTP helpers, `queryAll`, a `ServiceTable` construct (CloudFormation unchanged) and one CLI helper for the owner scripts.
  - `@gerdquest/api-types/common` for the shared campaign-id and date schemas; a shared `Fight` base type for combat and dogfights; shared e2e steps.

## [0.37.0] — 2026-12-07

### Changed
- **Campaign tests are written per style, not per story.** The eight per-campaign files (`brightwatch`,
  `emberroad`, `halcyon-year`, `starwake`, `verdant`, `santa`, `newyear`, `thaw`) and the Ember-Road-only
  `scenes.test.ts` are replaced by style suites in `tests/campaigns/`, each choosing its campaigns from data:
  - `every-campaign`: unique ids and page count, no weekday or (when the player picks) hero names, scenes drawn and
    used, hero level caps match the level-ups on offer, no repeated abilities, and every hero plays to the end.
  - `year-long` (no `season`): no date gaps, Sat+Sun weekend pages, in-world months follow real ones, a long fight
    every month, a dogfight every month where there are dogfights, and the hero relay up to the pick page.
  - `seasonal` (`season`): one page a day from the 1st, same date every year, leap-day page, the season window and
    start date, event flagging, pacing (bosses on 7/14/21 after rests, two level-ups), keepsakes within the month,
    and every one of the campaign's achievements earnable by a bot that takes options that leave a mark.
  - `gated-choices` (options with `requires`): requirements name flags or marks set on earlier pages, no step can
    be locked, versioned steps show exactly one version, and the reducer refuses locked options.
  - `chapters` (`legacy`): two outcomes per chapter, decided once per chapter by a boss or a choice, later chapters
    use both, one outcome per chapter in a run, and locked-option labels never spoil.
  Assertions that only restated a story's data (boss page numbers, resolution pages, bosses' stats) are gone; the
  references, portraits and catalog-matches-pack checks they repeated were already covered by `packs`,
  `portraits`, `foe-portraits` and `registry` tests. 1055 tests (was 1008), about 1,100 fewer lines.
- Shared test helpers in `tests/helpers/`: `content.ts` (`effectsOf`, `textsOf`, `campaignsWhere`, …), `play.ts`
  (`newRun`, `finishPage`, `playRun` with first/second/greedy policies; `playYear` now wraps it) and
  `storage.ts` (`stubStorage`), replacing copies in 13 files.
- Engine: the seasonal achievements share `everyPageOnItsDay(state, days)` and `seasonYears(states, id)`, replacing
  `everyDoorOnItsDay`, `everyJanuaryPageOnItsDay`, `everyThawPageOnItsDay`, `adventYears`, `januaryYears` and
  `februaryYears`. Achievement ids and checks are unchanged.
- `src/ui/sceneArt.ts`: `campaignScenes(id)`, the scene names a campaign has art for.
- CLAUDE.md: tests are per campaign style.

## [0.36.1] — 2026-12-07

### Changed
- **CI: `speed` and `e2e` run in the Playwright container image** (`mcr.microsoft.com/playwright:v<version>-noble`).
  It already has Chromium and its system libraries, so the jobs no longer run `playwright install-deps` (apt-get).
  On 0.36.0's Pages deploy a slow Ubuntu mirror (61 kB/s) held that step for 9½ minutes, `speed` hit its
  10-minute timeout, and the deploy was skipped. A small `playwright version` job reads `@playwright/test` from
  `package-lock.json` so the image always matches the installed version, including after Dependabot bumps.
  The browser cache steps are gone too.

## [0.36.0] — 2026-12-07

### Added
- **`campaign_finished` analytics event** (#21). Sent once, with the campaign id only, when a run's `finished`
  flips to true (`NEXT_DAY` past the last page). Counter key `campaign_finished#<campaign>`. Works signed in or
  not, like every count; Do Not Track and GPC still send nothing. Privacy page lists it.
- `npm run analytics` shows a `finished` column per day and a per-campaign table of starts, finishes and a rough
  finish rate (`infra/cdk/scripts/campaign-report.ts`, tested).

### Fixed
- `campaign_started` was sent before the full-desk check, so a refused start still counted. It now counts only
  once the run is put on the desk.
- **`page_completed` never fired** (since 0.22.0, #122). It was checked in the `dispatch` hook, but pages turn in
  `forward()` via `turnThrough`, which never goes through `dispatch`. Both counts now come from one pure helper,
  `progressEvents(before, after)` in `src/analytics.ts` (tested), called wherever pages can turn. It emits one
  `page_completed` per page passed and `campaign_finished` when `finished` flips.

## [0.35.0] — 2026-12-06

### Added
- **Paid campaigns in the app** (#3, step 2, client). The device never holds more of a paid campaign than the server
  has released to this player.
  - Engine: `registerReleaseLoader(id, fetchRelease)` registers a campaign that the server releases by run.
    `loadCampaign` asks with no start date (for choosing a campaign: heroes and dates, no pages). `loadForRuns`
    asks for the earliest start among the campaign's runs, once per start and day, and merges each answer. Pages
    are only ever added; a new pack version replaces them. Foes and items register only as their pages arrive.
    `runsCovered` counts a campaign as covered once asked today, so a server a few hours behind the device's
    clock can't leave the desk loading. `isServerReleased(id)` tells the two kinds apart.
  - App (`src/paidCampaigns.ts`, `src/cloud/commerceClient.ts`): after sign-in the library comes from
    `GET /v1/library`, its entries are checked with `entrySchema` and registered, and the library is remembered
    for offline start-ups. Released packs are kept in IndexedDB (`gerdquest-paid`), and a copy is only replaced
    by a newer version or one with as many pages or more. They are read from there only when offline or signed
    out. Starting a paid run registers it with the server first, and a refusal shows as a toast. Signing out
    forgets the library and the kept pages. Deleting the account also calls commerce `DELETE /v1/me`.
  - `VITE_COMMERCE_API_URL` turns paid campaigns on: set for dev, not yet for prod.
- Commerce API: `GET /v1/packs/{id}/pages` without `start` returns no pages, only the entry, heroes and page dates,
  for choosing a campaign before its run exists.

### Changed
- Privacy page: what an account stores for server-released campaigns (which ones you may play, run start dates,
  the time zone sent with each request, pages kept on the device until sign-out), and that account deletion
  removes them.

## [0.34.0] — 2026-12-06

### Added
- **Pack formats** (#3, step 1). A campaign pack can say which format it needs (`packFormat`, default 1). The engine's
  `PACK_FORMAT` (`packages/engine/src/engine/packFormat.ts`) is the newest it can run. `parsePack` and `parseManifest`
  refuse a pack with a newer format, or a `rulesetId` the app doesn't have, before the strict schema runs. They throw a
  `PackTooNewError` (a `PackError` with `needsUpdate`) whose message asks the player to reload and update. Bump
  `PACK_FORMAT` whenever a pack can use something an older engine can't run.
- **`npm run pack:check -- <pack.json | manifest.json> [--previous <old>]`** (`scripts/pack-check.mjs`). It checks a
  whole pack, or a monthly manifest and every month file it lists, exactly as the app loads them, against the base
  content plus the pack's own. With `--previous`, `layoutProblems()` also checks that the update keeps every existing
  page at the same index and date, plus the same id, first date and ruleset, so saved runs keep working. Pages may be
  added at the end.

- **Date release on the server** (#3, step 2, backend). A new **commerce** service
  (`infra/cdk/lib/services/commerce/`, ADR 0005) has three parts:
  - A private S3 bucket of whole packs (`packs/<id>/<version>.json`). It blocks all public access, takes no ACLs and
    accepts SSL only, and only the service's function can read it.
  - A `commerce` table holding the catalog, entitlements and registered runs.
  - A JWT-protected HTTP API. `GET /v1/library` lists free and owned campaigns. `POST /v1/packs/{id}/runs` registers
    a run, accepting only a start date that `startDateOptions` offers that day in the player's time zone. `GET
    /v1/packs/{id}/pages?start&tz` returns only the pages that run has unlocked. `DELETE /v1/me` removes the player's
    runs and entitlements. Responses are `private, no-store`.
- **`releasePack()`** (`packRelease.ts`) builds a released pack: the manifest fields (no month file list), the bodies
  of unlocked pages, and only the items, foes, party members, ships, crew, upgrades and legacy marks those pages or
  the catalog entry name. `parseReleased()` and `fromReleased()` load one in the app, with unreleased pages as
  stubs.
- **`npm run pack:upload -- <pack.json> [--free] [--stage dev|prod]`** checks a pack and refuses an update that
  moves pages. It then writes the pack to the private bucket and points the catalog at it. **`npm run pack:grant --
  <id> --email <email>`** gives a player a campaign before checkout exists. Paid packs stay outside the repo.
- `@gerdquest/api-types/commerce`: request and response shapes for the commerce API.

### Changed
- `infra/cdk` type-checks with bundler module resolution so it can import the engine package. Its code only ever
  runs through esbuild or tsx.
- The pack schema's ruleset list now comes from `RULESETS`, so a new ruleset needs one edit.
- `pageLayout()` (`packChunks.ts`) gives every page's authored [month, day, span]. `splitPack` uses it for the
  manifest's `dates`.

## [0.33.0] — 2026-12-03

### Added
- **A picture for every foe** (#162). The new `src/ui/portraits/foes.ts` adds `portraitSpec(id)`, which returns the
  hand-made spec (bosses, `specs.ts`) or one built from the enemy's name and description: wolves are beasts, crows
  and moths birds, wraiths and shades ghosts, swarms a host, clockwork and drones constructs and machines, spore and
  bramble things plants. People get props by what they are (archers bows, marines rifles, knights sword and shield,
  cultists staves, raiders daggers), and drowned or risen people are drawn pale. Colours come from a hash of the
  name. Enemy craft use a new `starship` creature shape. A test checks that every enemy and craft in every campaign
  resolves to a portrait. About 2 kB gzipped on the play page, with no per-enemy art.
- **Enemy cards** show the portrait (decorative; the card names the foe). Bosses, meaning foes with hand-made art,
  get a framed portrait and a "Boss" tag.
- **Scenes** show up to three standing foes facing the hero (`Scene` `actors.foes`). The boss is in front and drawn
  large, the rest smaller behind. Ship battles show their craft flying. Defeated foes leave the scene. This replaces
  the old rule that only a lone boss appeared.

## [0.32.0] — 2026-12-03

### Added
- **Letters Before the Thaw** (#128, part of #125): the February seasonal campaign, `thaw` (content ids `lt_`).
  28 pages (Feb 1–28), open until Mar 7, modern rules, enemy health factor 1.1. Four heroes: Pip Fenwick,
  Odalys Marrow, Wendell Thimble, Ione Vesper. Bosses on 7, 14, 21 and 28 use January's stats, and rests are on
  6, 13, 20 and 27. Twelve letters, three a week, chain within each week like January's resolutions; each fully
  delivered week colours the finale. Design note in `packages/engine/src/content/campaigns/thaw/YEAR.md`, art in
  `src/ui/scenes/thaw.tsx` and `thaw.css`. The balance sim gives 9.0% of runs a death, all at the finale
  (January 10%, Santa 12%).
- **Leap-day pages:** `season.leapDayPage` on a catalog entry adds a page that exists only in leap years (the pack
  carries `pageCount + 1` pages, the last dated Feb 29). A run's length is `pageTotal(campaign, startDate)`, and
  `seasonPageCount(entry, year)` gives a season's length. Unlocks, finishing, the desk, the shelf, status, save
  migration and the grace window all use them. Thaw's page 29, The Leap Letter, is a no-fight epilogue with a
  trinket and the secret achievement The Borrowed Day.

### Changed
- **Per-campaign scene art and CSS load with the campaign** (#146). `src/ui/sceneArt.ts` registers each campaign's
  `src/ui/scenes/<id>.tsx`, which imports its own `<id>.css` (the card theme, ambient motion and
  `[data-paper|edge|dice='<id>-…']` looks). `Scene` draws the generic scene until the chunk arrives. The service
  worker precaches the chunks. Play page first load: scripts about 163 → 145.8 kB, styles about 18.0 → 17.1 kB.
  The budget is now 160 / 18.8 kB, and `scripts/load-budget.mjs` fails if a campaign's art reaches the play first load.
- **Overlapping events:** `seasonalEvents` lists the event whose season began most recently first, so from
  February 2 to 7 the New campaign button and highlight lead with February rather than January's grace week.

## [0.31.0] — 2026-12-02

### Changed
- **Enemy health.** Enemies have health that every landed hit wears down (`combat.ts`: `enemyHealth`,
  `DEFAULT_HEALTH_FACTOR` 1.2, and `CombatState` enemies gain `hp` and `max`). Health is toughness × the campaign's new
  catalog field `enemyHealth` (tuned with the sim: Brightwatch 1.25, Halcyon 1.22, Santa and Verdant 1.25, Starwake 1.3,
  Ember Road 1.4), or an enemy's own optional `health` (pack schema). Saves mid-fight from before count enemies at full
  health. Halcyon's solo stun still applies: before the final round, a felling blow leaves a lone enemy on 1, Stunned.
  Round lines read "hit for 3 (2 of 5 health left)". Balance results are in docs/balance/REPORT.md.
- **Enemy cards** show a health bar and "Health n of m" in place of "Defeat with N+ dmg".
- **Load budget:** play-page styles 18 → 19 kB (see load-budget.json), until #146 moves per-campaign CSS out.

## [0.30.0] — 2026-12-02

### Changed
- **Fight results are plain to see.** When a fight ends, the engine keeps its aftermath on the fight itself:
  `CombatState.outcome` and `DogfightState.outcome` hold the log lines written after the final round's blow-by-blow
  (the win or lose text, rewards, damage, the death table). The new shared `FightResult` card shows
  **Victory!** or **Defeated**, those lines, and the hero's health. It replaces the small grey "Victory." or
  "The fight is over." line in both combat and ship battles.
- **Lottery result.** `DayProgress.lotteryResult` keeps the d6 roll and what it paid. The rest/lottery section shows
  a result box (the die, "You win/lose n <currency>", the roll and the purse) instead of a disabled "Lottery played"
  button. Saves from before this change just say "Lottery played".

## [0.29.0] — 2026-12-02

### Added
- **Tutorial reward:** finishing A Week at the Desk earns the achievement *A practice week* (`practice-week`, tagged
  `campaign: 'tutorial'`), which unlocks a desk-wide dice look, **Brass-pin dice** (`desk-brass-pin` in
  `DESK_STYLES`, with its CSS in App.css). It's the one achievement whose check sees the tutorial run. Every other
  check still runs through `withoutTutorial`.

## [0.28.0] — 2026-12-02

### Changed
- **Shelf: Keepsakes → Open stories.** Each campaign on the desk is a small book (`OpenStories.tsx`, reusing the
  Bookshelf's `Cover` and `.book-front` styles) showing days played and "✦ n of m keepsakes". Opening one shows
  that run's keepsakes in a dialog. The keepsake list moved into a shared `KeepsakeList` (`Keepsakes.tsx`), which the
  Bookshelf's book card now shows too. Shelved runs no longer appear among the open stories. The old
  `.keepsake-set(s)` styles are removed.

## [0.27.1] — 2026-12-02

### Fixed
- **Achievements for campaigns not on the desk** (such as The Stopped Year's) were listed on the Shelf. `AchievementDef`
  has an optional `campaign`, set on every finish achievement and the Verdant, Santa and January ones. The new
  `shownAchievements(activeCampaigns, earned)` keeps desk-wide achievements, a campaign's own while a run of it is on
  the desk (not on the Bookshelf), and anything already earned. The Shelf's "X of Y earned" counts what it shows.

## [0.27.0] — 2026-12-02

### Added
- **Tutorial campaign (#149), `tutorial`: "A Week at the Desk".** Seven pages, one of each kind of page the engine
  supports (hero choice, do-it and choose steps, any-order list, a three-band check, loot and pickpocket icons, a shop
  with a hire, gear, a one-foe fight with a forgiving loss, a rest). It reuses the base heroes (Wren, Isolde, Corin),
  Fog-mite and items, so it has no content pack. `tests/tutorial-campaign.test.ts` keeps a table of page kinds, so a new kind
  of page must be added to the tutorial.
- `tutorial: true` on a catalog entry (and in the pack schema). `defaultStartDate` backdates it by
  `TUTORIAL_BACKDATE_DAYS` (7), the only campaign allowed to, so every page is open at once.
- A fresh desk (no runs, empty Bookshelf) offers **Play the tutorial** or **Skip to choosing a campaign**.
- Its closing card is **Congratulations**: **Choose your first campaign** puts the run on the Bookshelf and opens the
  New campaign picker.

### Changed
- The tutorial never counts toward the desk's 5 year-round spaces (`deskFull`), nor toward Wanderer, Well travelled,
  Every road, Completionist, Full circle or Juggler. The tooltip tour (`Tutorial.tsx`) stays hidden while the
  tutorial tab is showing. Starts and pages are counted by the existing `campaign_started` / `page_completed` events.
- **New campaign layout:** the tutorial sits in its own section (`.tutorial-pick`) above a "Campaigns" heading instead
  of being the last campaign card, and a **‹ Back to desk** button sits at the top (the bottom "Back" now reads "Back to desk").

## [0.26.0] — 2026-12-02

### Changed
- **Bookshelf is a cover view (#148).** `ui/Bookshelf.tsx` shows the selected book front-on (campaign scene art, title,
  hero portrait, status, %) with the other books as spines either side (3 each side, 1 under 520px), arrows and
  left/right keys to browse, no wrap (end arrows disabled), no arrows for a single book, and a slide/turn animation that
  `prefers-reduced-motion` turns off. Clicking the centre book opens the existing book card.
- New engine helpers in `engine/bookshelf.ts` (kept out of `shelf.ts` so they stay in the lazy chunk; the play-page budget has no headroom): `bookCompletion` (pages reached / pages the campaign holds, which for a
  campaign still being written is the pages written so far; finished is 100%, never 0%) and `shelfOrder` (most
  recently shelved first).

## [0.25.2] — 2026-12-02

### Fixed
- **Backend deploys on every merge.** Each PR's version bump edits `infra/cdk/package-lock.json` and
  `packages/api-types/package.json`, which matched `deploy-dev.yml`'s paths, so every merge deployed dev and asked for
  a prod approval (since 0.24.2). Both files are now excluded from the trigger. A real dependency change still deploys,
  because it also edits `infra/cdk/package.json`. A lockfile-only update needs a hand-run deploy.

## [0.25.1] — 2026-12-01

### Changed
- **Check options show their bonuses.** A check now reads e.g. `d20 + Intellect (+2) + Tidelore (+2)` instead of
  `d20 + Intellect`. It lists every modifier the roll will add: the trait, page bonus, curse, matching passive
  abilities and situational upgrades. The new `engine/checks.ts` (`checkMods`, `checkFormula`) builds the list for
  both the option text and the roll, so they can't disagree.

## [0.25.0] — 2026-12-01

### Added
- **The Bookshelf** (#139). Finished and ended campaigns leave the tabs and become books on the Shelf, with nothing
  lost. A finished run shows a "Your tale is done" card with **Put it on the shelf**, and moves to the Bookshelf by
  itself 7 days after that card is first shown. A seasonal run not finished when its window closes (last page + 7 days)
  becomes a read-only book marked **Not completed in time**, which says when the campaign comes back. A year-round run
  can be put on the shelf from its tab and taken back down. Each book shows its status, days played, keepsakes,
  achievements, ending, journal, Export and Delete. Engine: `shelf.ts`, `GameState.shelved`/`closingSeen`, and
  `SHELVE`/`TAKE_DOWN`/`SEE_CLOSING` actions. A shelved run ignores everything but an allowed take-down. The flag
  lives in the save body, so export, save codes and cloud sync carry it with no API change.
- **Desk limits** (#139). Up to 5 year-round and 2 monthly campaigns on the tabs, in separate spaces. Books count
  toward neither. When a space is full, New campaign explains why and offers to put a campaign on the Bookshelf.
  Desks already over a limit keep everything.
- **Desk-wide achievements** (#124). Six that belong to the whole desk, not one campaign: Wanderer (start runs in 3
  different campaigns), Well travelled and Far travelled (finish 2 and 4 different campaigns), Every road (finish
  every catalogued campaign), Many hands (play as 10 different heroes) and Full circle (start a new run of a campaign
  you already finished). They unlock a Compass token, an Open-hand token, a Silver rim, a Star rim and Worn-map page
  paper, all shown in Customize. `Progress` gains `started` and `finished` campaign-id lists (merged by union, and
  optional in older records), so these survive deleting a run. Achievements can now name the cosmetics they unlock
  (`achievement` on token cosmetics, plus `DESK_STYLES` for looks). The Gilded rim uses the same mechanism, and new
  unlocks are announced in the same step the achievement is earned. Second road is left for later, because only
  Verdant records outcome marks.
- **Analytics: hero choices** (#123). A new anonymous `hero_chosen` count is sent when a player confirms a hero. It
  carries the campaign, the hero content id, and `how` (`start` or `carry_on`). Nothing is sent on cancel or for a
  fixed start hero. Counter key: `hero_chosen#<campaign>#<how>#<hero>`. `npm run analytics` gains a Heroes section
  listing every roster hero, including those picked 0 times. The privacy page (version 2.3) lists the new count.

## [0.24.4] — 2026-12-01

### Fixed
- **Privacy page and terms** said accounts were "not available yet". Privacy is now version 2.2 and terms version 1.3,
  both describing accounts as live. Google sign-in (on hold, #120) is described as not offered yet, and the page says
  it will be updated before it is offered. The Google line under Third parties is removed until then.

## [0.24.3] — 2026-12-01

### Changed
- **Analytics on in prod** (#21): `.env.production` sets `VITE_ANALYTICS_URL` to the `gerdquest-prod-analytics` API
  (`https://ne3z3pow76.execute-api.us-east-1.amazonaws.com`, from SSM `/gerdquest/prod/analytics/api-url`), deployed
  in run 46798844928. Smoke-tested: a valid event returns 204, an unknown one 400. Dev builds and localhost still send
  nothing.

## [0.24.2] — 2026-12-01

### Changed
- **Backend deploys kick off on merge.** `deploy-dev.yml` still runs on merges that touch `infra/cdk/` or
  `packages/api-types/`, now with no approval step (the `dev` environment drops its required reviewer; the PR merge is
  the approval). When that dev deploy succeeds, `deploy-prod.yml` starts by itself through `workflow_run`, checks out
  the same commit dev deployed, and waits in the `prod` environment for the owner's approval. Prod can still be run by
  hand. A failed or hand-run dev deploy doesn't chain to prod.

## [0.24.1] — 2026-12-01

### Fixed
- **New campaign button per month:** it was always dressed for December. Now it takes the open event's look (`festive-<id>` in App.css,
  a corner mark from `FestiveMark` in `Desk.tsx`), falling back to the event's theme colour (`--fest`) for months
  without their own dressing. January gets midnight blue with twinkling gold stars and a bell.

## [0.24.0] — 2026-12-01

### Added
- **The Stopped Year** (#127, part of #125): the January seasonal campaign, `newyear`. 31 pages (January 1–31),
  open until February 7, modern rules, four heroes, bosses on 7, 14, 21 and 30, rests on 6, 13, 20 and 27. Content in
  `packages/engine/src/content/campaigns/newyear/` (design note `YEAR.md`), scene art in `src/ui/scenes/newyear.tsx`,
  portraits, the `theme-newyear` card theme, its three desk looks, and the `thirteen-bell` emblem art.
- **Resolutions:** three per run, each tested three times by an extra "Keep your resolution" option; keeping one every
  time sets `jy_<r>_kept`. Achievements: Every page on its day (`jy-every-page`), Every resolution kept
  (`jy-resolutions`), Back next January (`jy-back-next-year`), plus the finish achievement.
- **Engine:** an option's `requires` can name a story flag as well as a legacy mark, and `hideLocked` leaves an option
  out (instead of showing it locked) while its requirement isn't met. Pages letter and count only the options they show.

### Changed
- Balance: the last two bosses are tougher than Santa's equivalents (see `docs/balance/REPORT.md`, "The Stopped Year").

## [0.23.0] — 2026-12-01

### Changed
- **Season window** (#126): a seasonal campaign can be started from day 1 of its month until `SEASON_GRACE_DAYS` (7)
  after its last page (`seasonWindow` in `engine/campaign.ts`), not just during its month. Windows that run into the
  next year (December's) count from last year's start, so `defaultStartDate` on January 1 is last December 1.
  `isInSeason`, `seasonStart`, `seasonDaysLeft`, `eventsToStart` and the start-date options use the window. Saving
  Santa is open until January 1.

### Fixed
- Vitest no longer collects tests from agent worktrees under `.claude/`.

## [0.22.0] — 2026-11-30

### Added
- **Install analytics** (#21, PR #122): our own AWS endpoint, no third party, cookieless, $0 within the free tier.
  New `gerdquest-<stage>-analytics` stack: public `POST /v1/events` on its own HTTP API (CORS limited to the site
  origins and localhost in dev, throttled 5 rps / burst 10, no JWT), one 128 MB Lambda that validates against the
  zod allow-list in `packages/api-types/src/analytics.ts` (body at most 512 bytes) and does an atomic `ADD` on
  `pk=DAY#<utc date>`, `sk=<event>#<dimension>`; rows expire after 400 days. The Lambda is granted
  `dynamodb:UpdateItem` only, logs no body or IP, and publishes its URL to SSM `/gerdquest/<stage>/analytics/api-url`.
  The table is retained with deletion protection in prod but has no PITR in any stage (disposable counters);
  `guardrails.test.ts` encodes that exception.
- `src/analytics.ts`: `track(event)` and `trackVisit()` via `navigator.sendBeacon` (fetch keepalive fallback), no retries
  or queue, never throws. Off without `VITE_ANALYTICS_URL`, in dev builds and on localhost, and with Do Not Track or
  Global Privacy Control. Events: `visit` (once per local day, last day in localStorage), `campaign_started`,
  `page_completed` (campaign and week), `days_played` milestones (3/7/14/30/60/100; days played rather than streaks,
  since the game rewards showing up, not unbroken streaks), `signed_in`. `checkout_started`, `purchase_completed` and
  `discord_linked` are reserved names the server refuses until #3 and #1.
- `npm run analytics [-- --days 30 --stage prod]` prints daily active players and counters from the table with your
  local AWS profile (`gerdquest-dev`, read-only Query).
- `ServiceApi` takes `publicOnly` (no authorizer or identity lookup, POST-only CORS).

### Changed
- Privacy page 2.1 lists exactly what is counted, retention and how Do Not Track or Global Privacy Control turn it off.

### Turning it on
Deploy dev (`gerdquest-dev-analytics`), then prod, then set `VITE_ANALYTICS_URL` in `.env.production` to the prod
stack's URL. Until then the live site sends nothing.

## [0.21.0] — 2026-11-30

### Added
- **Form error states** (#16, PR #121): inline `.field-error` messages linked with `aria-describedby`, `aria-invalid`
  on bad fields, checked on blur and submit. `validateEntry` (`src/calendarNotes.ts`) checks calendar entries (blank,
  over `ENTRY_TEXT_MAX` = 500, bad `HH:MM`); the day panel form is `noValidate`, no longer capped at 200 characters by
  `maxLength`, and its buttons are no longer disabled. Campaign notes no longer use `maxLength`; over `NOTES_MAX` the
  draft stays in the box, is not saved, and shows a message. The import dialog names the file, rejects empty and
  over-10 MB input and has clearer `parseSaves` messages. Account: the Delete confirm validates on blur/submit, and
  failed Sync now / Delete account show `accountErrorText` (`src/cloud/errors.ts`) with a Try again button; the typed
  confirm text is kept. New campaign: the "already have this run" error is linked to the start-date group and buttons.
- Not covered: there is no hero name field, no contact form, and HeroSheet has no text inputs; the dev-only date input
  in Desk is unchanged.

## [0.20.0] — 2026-11-30

### Added
- **Thank-you view** (#17, PR #119; purchase use waits on #3): `ThankYou` (`src/ui/ThankYou.tsx`) is a reusable
  `Modal` that confirms a finished action (title, plain lines, primary and optional secondary action, `kind`).
  First use: after a sign-in redirect completes and the first sync has run, `start()` in `src/cloud/index.ts`
  records a `SignInWelcome` (`src/cloud/welcome.ts`: synced or not, campaigns backed up, campaigns brought in).
  The desk takes it once (`takeSignInWelcome`), so reloads don't repeat it. It is in-app, not a separate URL, so
  no new page, `noindex` or sitemap entry is needed. The purchase flow (#3) can render it from its
  `success_url` with the campaign name once the entitlement is confirmed server-side.
- **Analytics hook point** (#21): `trackEvent` in `src/analytics.ts` is a no-op called from `ThankYou`.
  No analytics provider exists.

## [0.18.1] — 2026-11-30

### Fixed
- **Sync status on phones** (#118): requests that never get an answer are retried (0.4 s, then 1.5 s) by
  `netFetch` (`src/cloud/net.ts`) for API calls and token refreshes, then fail as `Offline`. Only `Offline` shows
  as offline; any other failure is an error and is logged. The status keeps the last sync time, and the `online`
  event re-syncs after an offline failure. Before, one dropped request after a phone woke said changes would sync
  later, even when the automatic push had already landed.

## [0.18.0] — 2026-11-30

### Added
- **Sign-in on the live site** (#113): production builds read the prod backend's public values from `.env.production`;
  the token menu ends with Sign in. Signed-out players skip the cloud startup step (`cloudStartupNeeded`) and make
  no backend calls. Privacy page says where Delete account is.
- **Prod backend** (#111, #112): `gerdquest-prod-*` stacks in the shared account (`sharedAccount`: dev owns the
  budget and the GitHub OIDC provider), deployed only by hand with `deploy-prod.yml` behind the `prod` environment.
  Deploy roles trust GitHub's immutable OIDC subject (`githubSubjectRepo`).
- **Desk-wide looks** (#114): page paper, page edge and dice are earned for the desk when any run reaches their
  milestones (`Progress.looks`) and chosen once for every campaign (`Progress.lookChoice`, default each campaign's
  own) in Customize → Looks. Older records adopt a run's picks once. Look attributes moved to the desk root.

### Changed
- Page edges are a colour (`--edge`) plus optional glow and frame the whole page and the selected tab (#114).

### Fixed
- Candy-cane dice rendered black: SVG dice can't use a CSS gradient fill; a test now guards dice fills (#114).
- The prod deploy's health check no longer reads SSM, which the deploy role can't (#113).

## [0.17.0] — 2026-11-30

### Added
- **Token menu** (#108, #109, #110): the token button opens a drop-down menu (`TokenMenu`): Customize, Settings,
  What's new (with `APP_VERSION`), and Sign in / Sign out last where cloud saves are configured. Customize
  (token chooser, appearance, campaign looks) and Settings open as pop-out `Panel`s; What's new is its own
  `Modal`. Menu items return focus to the token. The token modal and the separate Settings button are gone.
- **Phone hero dock** (#100): at ≤600px the hero sheet becomes a bar fixed to the bottom (token with a health
  ring, key stats) that slides the full sheet up.
- **Cloud saves, dev builds only** (#2, #99, #102, #107): saves API on DynamoDB (`infra/cdk`, `packages/api-types`),
  `SaveStore` seam, and in the game optional Cognito sign-in (PKCE), background sync (slots last-writer-wins with
  rev checks, progress merged, calendar merged then last-writer-wins) and Delete account (`DELETE /v1/me`, then
  Cognito `DeleteUser`). Configured only by `.env.development`; production builds have no account features.
- **Deploys from GitHub** (#106): `gerdquest-<stage>-deploy` stack (GitHub OIDC provider and a role limited to the
  CDK bootstrap roles) and `deploy-dev.yml`, gated by the `dev` environment's required reviewer. No stored AWS keys.
- **Secret guards** (#105): gitleaks in CI, `npm run scan:secrets` over the built site, a refusal to build with
  credential-like `VITE_*` names, and a template guardrail test.
- Load-speed CI check (#98): gzipped first-load budget and a Lighthouse mobile job.

### Changed
- Late foes move into their month's pack file (#98); a notice explains a failed month download and retries.
- Player notes are capped at 64 KB, with a characters-left counter near the cap (#102).
- Privacy policy 2.0 and terms 1.2 cover optional accounts and cloud saves (#104).

### Fixed
- A weekend page opened on a Sunday shows as Sat – Sun (`deskSpanStart`) (#103).
- Phone top bar: Day / Calendar / Shelf labels no longer overlap at 360–390px (#101).

## [0.16.0] — 2026-11-29

### Added
- **Offline play** (#94, #96): build-generated service worker (`scripts/sw-template.js` → `sw.js`) precaches the app
  shell from the bundle output and caches `packs/` cache-first at runtime; versioned caches, stale packs dropped on
  activate, update check on visibility change, and an accessible Reload / Later notice (`src/ui/UpdatePrompt.tsx`).
  Registered in production builds only. Privacy page gains a paragraph on the offline cache (policy still v1.1).

### Changed
- **Monthly pack files** (#95, #96): each campaign builds to a manifest plus one content-hashed file per month; the
  app loads only months its runs have reached (`loadForRuns`), plus the next month up to 7 days ahead for offline.
  Unloaded pages are locked date-only stubs; content-version stamps unchanged.
- **Rewards and looks as data** (#90, #96): keepsakes, looks, rims, emblem, finish achievement and card theme live
  on each catalog entry (`rewards`, `theme`), validated by `packSchema`; id-keyed tables removed.

### Fixed
- Flaky `play.e2e` text check when the dice rolled a natural 1.

## [0.15.0] — 2026-11-28

### Added
- **Saving Santa** (#89): a 25-page December advent campaign (`season: { month: 12 }`) that can only be started in
  December and returns every year; runs always start on December 1 (`isInSeason`, `availableCatalog`,
  `seasonalEvents`, `eventsToStart`, `seasonDaysLeft`). Holiday keepsakes at doors 3/7/12/18/25, looks, token rims
  and emblem, 8 SVG scenes, `theme-holiday`, and achievements (finish, every door, nice list, back next year).
  Festive New campaign button and an event highlight on the New campaign screen.
- **Story flow** (#91): `Day.opening` lines on every page of every campaign (about 1,520), with won/lost variants
  after fights. `GameState.flags`, the `flag` effect, and `won:<id>` / `lost:<id>` recorded on `NEXT_DAY`, with a
  journal fallback for older saves. "Last time" recap in `DayView`. `tests/openings.test.ts` covers every campaign.
- Contact address in every footer and on privacy and terms, now version 1.1 (#22, #87).
- Infra: CDK app in `infra/cdk`, one stack per service (platform, identity, saves), synth only; ADR 0005 (#88).

### Changed
- **Campaign packs as data** (#90, #92): in-world dates are `calendar` data; `loadCampaign` validates every pack
  with a strict zod schema plus id-reference checks (`engine/packSchema.ts`, lazy-loaded); the web build writes
  packs to `packs/<id>/<hash>.json` and fetches them (`src/campaignPacks.ts`). Unknown scene names draw a generic
  scene. Content-version stamps are unchanged, so saves resolve as before.

## [0.14.0] — 2026-11-27

### Added
- Regression test: Shop Buy/Sell buttons use the campaign's currency letter (`c` for Halcyon's credits, `g` otherwise).

### Changed
- **Faster phone load** (#82): Cormorant Garamond and Inter self-hosted from `public/fonts` (Latin subsets, OFL 1.1),
  replacing the render-blocking Google Fonts stylesheet on all five pages; the privacy page says no font request leaves
  the site. Shelf, Settings, Export/Import, Calendar, Tutorial, Journal, Notes and New campaign load lazily
  (`src/ui/lazyScreens.tsx`). Mobile Lighthouse FCP 1.5 s → 0.9 s on landing and play.
- **Verdant hero spread** (#83): starting HP, Defense and damage die retuned; per-hero death-table hits now within
  about 2.2x (was about 15x). See `docs/balance/REPORT.md`, Hero spread pass.
- **Starwake December** (#84): Ashe Calloway and The Hollow Needle stat lines softened; December runs with a death
  41.7% → 27.3%, months 1–11 unchanged.
- Lint: jsx-a11y keyboard rules (#80) and react / prefer-tag-over-role rules (#81) cleared and set to error.
  ItemTip is a real button; modal backdrops close on a target check; `role="status"` became `<output>`;
  token name helpers moved to `src/ui/tokenNames.ts`.

### Fixed
- Halcyon market showed `Buy 10g` / `Sell 5g` for credits; it now shows `c` (#85).

## [0.13.1] — 2026-11-25

### Added
- Phone-only home link (house icon, `../?stay`) in the topbar at ≤600px, where the text brand is hidden;
  phone topbar spacing trimmed to fit (#76).
- e2e coverage: mid-story hero hand-off confirm (Go back leaves the save unchanged, confirm swaps the hero)
  and the hero confirm at 390px in light and dark (#78).
- Balance report: Verdant Accord full-year check, chapters 1–10, 300 runs; no tuning needed (#77).

### Changed
- `e2e` is now a required status check on `main`, alongside lint, typecheck, test and build.

## [0.13.0] — 2026-11-25

### Added
- **Verdant Accord Chapters 9–10** (#73): `days/m9.ts`, `days/m10.ts`; 52 new pages (208 → 260, ends Oct 31),
  `chaptersWritten: 10`. Legacy pairs `va_l9_win`/`va_l9_loss` and `va_l10_win`/`va_l10_loss`; finales read earlier marks.
  Level 8 (cap), Firstwater Dewdrop trinket, shops SHOP_FARM/SHOP_RIVER. Balance report updated for ch5–10.
- **Hero confirm** (#64, #72): `src/ui/ConfirmHero.tsx` gates every hero pick (New Campaign, Preview, prologue Begin,
  mid-story `setHero`); nothing is dispatched until confirmed.

### Changed
- **Campaign tabs** (#63, #74): `src/ui/TabStrip.tsx`; tabs wrap above 600px, scroll with edge fades, ‹ › buttons and
  wheel-to-horizontal at phone width; long titles ellipsized with full text in `title`.
- Reward toast label is sentence case (#60, #71).

### Fixed
- `Modal` autofocus ran both focus calls, so the close button stole focus from `data-autofocus` (#72).
- Explicit 60 s timeouts on long playthrough tests (#59, #71).

## [0.12.1] — 2026-11-25

### Changed
- The game title in the desk's top bar links back to the start page (`../?stay`, so returning
  players aren't redirected straight back into the game).

## [0.12.0] — 2026-11-24

### Changed
- **Save format v2** (`packages/engine/src/engine/saveFormat.ts`, `packVersion.ts`). `GameState.version` is now `1 | 2`.
  The in-memory state is unchanged (journal lines are text); at the storage boundary (localStorage slots, bundles,
  codes) `journal` is replaced by `jrnl`: authored lines (option results, check results, combat/dogfight texts) are
  content coordinates into the campaign pack, and engine-generated lines are number/name-abstracted templates stored
  once per save. Every line is verified by decoding it again at encode time, so v1 text === render(v2) and anything
  that does not round trip stays a literal.
- **Content version stamp**: each save records the pack's version (FNV-1a hash of its pages, computed at pack
  registration, plus the optional `version` field of the campaign entry). References that no longer resolve show
  "(entry from an earlier version)" instead of failing. No per-reference fingerprint (see ADR 0004).
- **Migration**: v1 slots are upgraded on load and rewritten as v2; v1 JSON files, v1 bundles (with calendar and
  progress) and `GQC1` codes are upgraded on import. Idempotent. Old app versions cannot read v2 saves.
- Save codes use the prefix `GQC2.` / `GQC2u.`; `GQC1` codes still decode. Codes carry only the newest 50 log entries
  (`CODE_LOG_KEEP`); slots keep the full 300. Full-year codes dropped from ~27-30k to ~7k characters (halcyon ~9.5k).
- `spikes/save-size.test.ts` reports v1 vs v2 raw, gzip and code sizes; ADR 0004 gains "Cloud save shape".

## [0.11.0] — 2026-11-24

### Changed
- Export produces a **save code** instead of a `.json` file. Format `GQC1.<base64url(deflate-raw(JSON))>.<CRC-32 hex>`
  (`GQC1u.` = uncompressed fallback when `CompressionStream` is missing); the JSON is exactly what the old export held
  (single state or the `questender.bundle`). Typos and truncation are caught by the checksum and reported as
  "incomplete or mistyped". Pure module `src/saveCode.ts` (`encodeSave`/`decodeSave`).
- Export dialog (per-campaign Export and Export all): read-only code field, Copy code, length in words, and
  Save as text file (`gerdquest-<name>-<date>.txt`). The backup reminder records an export on Copy or Save.
- Import dialog: paste a code or choose a file. Old `.json` exports (and `.txt` code files) still import.
- Privacy page describes export as a code, not a file.

## [0.10.0] — 2026-11-24

### Changed
- Renamed the game from Questender to **GerdQuest Calendar**: page titles, landing, legal pages,
  manifest (`short_name` GerdQuest), share image, README, export file names (`gerdquest-…json`).
- The repository is now `NerdyToddGerdy/gerdquest-calendar` and the site moved to
  `https://nerdytoddgerdy.github.io/gerdquest-calendar/` (`SITE_URL`/`SITE_BASE` defaults, e2e
  server path). Saves are unaffected: browser storage is per origin and the storage keys, bundle
  format and the internal `@questender/engine` package name are unchanged.

## [0.9.0] — 2026-11-24

### Added
- The Verdant Accord chapters 5–8 (May–Aug): Highmarrow Burns, The Saltward Passage, The Ashen
  Isle, The Kindling Height. 208 pages; chapters 7–8 decide their legacy by a choice step;
  catalog marks the campaign as partial (#57).
- Return rewards and achievements (#56): per-campaign days played (no streaks), themed keepsakes
  and looks (page edge, paper, dice) at milestones, "Well rested" return boon, a weekly chest,
  19 achievements on a new Shelf tab, toasts. Data-driven cosmetics registry.
- Avatar tokens (#56): hero portrait close-ups earned by playing a hero, themed borders from
  campaign milestones, picker next to Settings; stored in the device progress record and Export all.
- Playwright end-to-end suite and `e2e` CI job against the production build under `/questender/`;
  test-only `?today=` pin compiled out of the Pages build (#53).
- `docs/PRINCIPLES.md` and root `CLAUDE.md`: no microtransactions; campaigns are the only
  potential revenue (#55).

### Changed
- Accessibility: hidden finds labelled neutrally, dice faces announced, jsx-a11y lint rules,
  image/svg naming test (#52). Dependabot ignores @types/node majors.
- Verdant review fixes: legacy mark when a hero wins and falls in the same fight, neutral
  locked-option label, chapters 1 and 4 softened (#54).

### Fixed
- Pip's shared pickpocket ability moved to base content (Verdant crashed without Ember Road loaded).
- The desk no longer freezes when the viewed date is past a finished campaign's last page (#57).

## [0.8.0] — 2026-11-24

### Added
- The Verdant Accord (`campaigns/verdant`): chapters 1–4 of a 12-chapter legacy campaign, with
  legacy marks that later options can require (`meetsRequirement`) (#46).
- The Starwake runs a full year: October–December, finale, levels 7–8, 14 new enemies and bosses,
  followers Ismay Tolliver and Hallam Marrow (#49).
- Static landing page at the site root; the game moved to `play/` (Vite multi-page build per
  ADR 0003). Returning players with saves are redirected; `?stay` keeps the landing page.
  Custom `404.html`, per-page titles and descriptions, Open Graph/Twitter tags and `og.png`,
  generated `robots.txt` and `sitemap.xml` (`SITE_URL`/`SITE_BASE` for the custom domain),
  sticky mobile CTA (#47).
- `privacy.html` and `terms.html` (v1.0), linked from the landing page, 404 and Settings (#48).

### Changed
- Balance pass 2: weaker heroes strengthened (Pell, Ysolde, Marisol, Kit, Corin, Hask), late
  Brightwatch rewards trimmed and Oct–Dec upgrades added, stronger Ember Road and Brightwatch
  finales; simulator gains a per-hero table (#50).
- Web app manifest `start_url` is now `./play/` (#47).

## [0.7.0] — 2026-11-24

### Added
- Runtime campaign registry (`registerCampaign`, `registerCatalog`, `registerCampaignLoader`,
  `loadCampaign(s)`, `registerContent`) and lazily imported campaign packs: each campaign has a
  small catalog entry (`meta.ts`) and its pages/content load on demand via
  `@questender/engine/content/bundled`. Main JS 1,018 kB → 427 kB (#42, refs #3 #15).
- Web app manifest and icon set, `theme-color` and Apple web-app tags; no service worker yet
  per ADR 0003 (d) (#41, closes #8).
- Persistent storage request (`navigator.storage.persist()`), storage status in Settings, and a
  snoozable backup reminder on the desk (`src/backup.ts`, `src/deviceStorage.ts`) (#41).
- Balance simulator (`packages/engine/src/sim/`, `npm run sim`) and `docs/balance/REPORT.md` (#44).

### Changed
- › advances when the selected campaign is done with the viewed date; other campaigns may lag
  and show "N behind" (`canGoForward`, `pagesOwed` in `desk.ts`) (#40).
- Enemy numbers retuned across all four campaigns from simulator results (#44).
- Followers add +1 to a skill the hero already has instead of nothing (#43).
- Halcyon Surge and Charges are point pools; the death table's drain also empties pools (#43).
- Contrast fixes in the light theme (accent, muted, good) and for band labels (#43).

## [0.6.1] — 2026-11-23

### Changed
- Desk arrows skip dates that only continue a page every campaign is already on
  (`nextDeskDate`, `prevDeskDate`, `deskSpanEnd` in `src/engine/desk.ts`), so a weekend page
  is one stop. › turns pages for every date it passes (`turnThrough`) and stays disabled until
  a new page exists after the range. The datebar shows the range ("Sat, Jan 3 – Sun, Jan 4").

## [0.6.0] — 2026-11-23

### Added
- Character portraits (`src/ui/portraits/`): a parametric SVG figure (build, clothing, hair,
  headwear, held item) and creature shapes (beast, bird, serpent, crab, construct, ghost,
  machine, plant, ship, fog, host). Looks for every hero and boss live in `specs.ts`.
- `Portrait` and `SceneActor` (`src/ui/Portrait.tsx`), shown on hero cards, the hero preview,
  the hero sheet and in page scenes (hero left; a lone boss on the right, mirrored).
- Imported artwork: an image in `src/assets/portraits/` named after a character id overrides
  the drawing everywhere (`src/ui/portraits/art.ts`).
- `tests/portraits.test.tsx`: every hero and boss has a portrait.

## [0.5.0] — 2026-11-23

### Added
- Settings menu (`src/ui/Settings.tsx`), opened from ⚙ in the header: Appearance, Your data
  (Import, Export all) and What's new.
- Light theme: `data-theme` on `<html>` (`system` / `light` / `dark`), stored as
  `questender.theme`; light colors in `src/index.css`.
- In-app changelog (`src/changelog.ts`) with an unseen-release dot on the ⚙ button
  (`questender.seenVersion`).

### Changed
- The calendar layout switch (Month / Wall / Week / Year) moved from `CalendarView` into the
  header beside Day / Calendar. `CalendarView` accepts a controlled `view` / `onView`.
- Import and Export all moved from the header into Settings. Per-campaign Export stays on
  each campaign's tools row.

## [0.4.0] — 2026-11-23

### Added
- Campaign: The Starwake (`src/content/campaigns/starwake`), Months 1–9 (234 pages, Jan 1 –
  Sep 30 2022, classic rules) with six heroes, levels 2–6, six followers and 36 enemies.
- 15 Starwake scenes (`src/ui/scenes/starwake.tsx`).
- `tests/starwake.test.ts`: calendar shape, content integrity, scenes and a seeded playthrough
  per hero.

## [0.3.0] — 2026-11-23

### Added
- Calendar view (Month, Wall, Week, Year) with page statuses, player entries, holidays and moon
  phases (`src/engine/almanac.ts`, `src/calendarNotes.ts`).
- Per-campaign Notes, saved and exported with the run.
- Hero preview, item tooltips, dice sounds with a mute toggle.

## [0.2.0] — 2026-11-22

### Added
- The desk: several campaigns at once on a shared date, each anchored to a real start date
  about a week back, with future pages locked.
- Rulesets: modern, classic (pools, followers) and frontier (ships, crew, dogfights).
- Campaigns: The Ember Road (classic) and The Halcyon Debt (frontier).
- Export all / Import of every campaign in one file.

## [0.1.0] — 2026-11-22

### Added
- First playable version: The Lamp at Brightwatch, one page per day with choices, d20 checks,
  combat, shops, level-ups, and save/export/import.
