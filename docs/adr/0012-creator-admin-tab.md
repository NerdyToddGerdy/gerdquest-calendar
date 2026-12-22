# ADR 0012: Studio admin on the creator page

- Status: Accepted (2026-12-14)
- Owner's decisions (2026-12-14):
  - "I want a ui for admin controls of creator. A separate tab only available to admins. I want to be able to see who has created stuff. As well as adjust who has what access. Add/delete users. It should be a table. Clicking on a user in the table should give me info about particular user. Like what campaigns they made."
  - "There should also be analytics connected to each campaign on the campaigns page."
  - Publishing: "Each page publishes to its own" environment.
  - Later the same day: "move publishing and archiving to the page too" (0.70.0, the section "Commerce service" below).
- Builds on: ADR 0005 (service boundaries), ADR 0007 (campaign studio), ADR 0011 (creator as the CMS)

## Context

Until now, studio administration happened only in the admin tool (`npm run admin:tui`, Creators tab). It needs the owner's AWS sign-in and runs only on their computer. The owner wants it on the creator page (`/create/`), usable from any device, for admins only.

The work is split between three services, each owning its part:

- **Identity:** the levels (Creator, Live editor, Admin) are its user pool's groups.
- **Studio:** owns the drafts and who made them.
- **Analytics:** owns the anonymous daily counters behind each campaign's numbers.

## Decision

**An Admin tab on the creator page, shown only to the admin group (`owners`). Each service answers admin-only routes for what it owns, and the page calls each one directly with the admin's access token (ADR 0005, rule 5).** Every route checks the token's `cognito:groups` itself. The JWT authorizer only proves who is calling.

### Identity service: studio people
New routes on the account API, which now exists whether or not Google is configured. The construct ids are unchanged, so nothing deployed is replaced.

- `GET /v1/admin/studio/people`: everyone with any studio level.
- `PUT /v1/admin/studio/people`: `{ email, levels }`, one account's whole set of levels. Adding a person is giving them a level.
- `DELETE /v1/admin/studio/people/{sub}`: takes away every level. Their drafts stay.

Rules:

- **No self-lockout:** an admin can't remove their own Admin level. Another admin has to, so the studio always keeps one.
- **Account must exist:** a person needs an account, made by signing in to the game once. An unknown email gets `404 no_account`.
- **When changes apply:** at the person's next sign-in, because the groups travel in their token.
- **Permissions:** the function gains `ListUsers`, `ListUsersInGroup`, `AdminListGroupsForUser`, `AdminAddUserToGroup` and `AdminRemoveUserFromGroup` on its own pool.
- **Throttle:** raised from 2/5 to 5/10 requests per second.

### Studio service: who made what
An admin's draft list also carries each draft's `owner` (account id) and `campaignId`. The campaign id is the pack's id, recorded on every save. A built-in campaign uses its own id. The page joins drafts to people by account id. Someone who made drafts but no longer has access still shows, marked "No access".

### Analytics service: each campaign's numbers
`GET /v1/admin/campaigns?days=N` (1–365) returns each campaign's runs started and finished, pages played and mean rating.

- **Its own function:** the public counter stays write-only, and this one may only `Query`.
- **API change:** the API gains a JWT authorizer for this route. Posting events stays public.
- **Earlier decision changed:** this replaces "deliberately no dashboard endpoint" (#21). The numbers are still anonymous counts, and only admins can read them.
- **Caching:** the browser may keep the answer for 5 minutes.

### Commerce service: publishing and archiving (0.70.0)
- `GET /v1/admin/packs`: what's published on this stage, archived included.
- `POST /v1/admin/packs`: `{ pack, free }`, publish a whole pack.
- `POST /v1/admin/packs/{campaignId}/archive`: `{ archived }`, archive, or offer it again.

**How a publish works:** the page reads the approved draft from the studio and sends its pack to commerce. The browser carries it between the services (ADR 0005, rule 5): neither service reads the other's storage.

**What commerce checks:** it runs the same checks as `npm run pack:upload` and `studio:publish`. They're shared code now (`lib/services/commerce/publish.ts`):
- the pack is checked exactly as the game checks it;
- an update that would move or drop a page players have saved runs on is refused;
- a campaign id the game ships with is refused (until ADR 0011's phase 2);
- an archived campaign stays archived.

A pack that fails comes back as `422 pack_problems`, with the list of problems.

**What the page checks:** that the draft is still approved, and the paid rule (AI art, or never asked, publishes free only). Commerce can't see the studio's review state, so for these two it trusts the admin, just as the command-line script trusts whoever runs it.

**Permissions:** the commerce function gains `PutObject` on `packs/*`. It still can't delete anything.

**Admin tool:** keeps its own publish and archive. It's also the only way to publish to the *other* stage, because a page acts on its own stage, and the page shows the command for that.

### The page
- **Tabs:** "Campaigns" (the existing tables) and "Admin". Admins choose the analytics period: 7, 30, 90 or 365 days.
- **Campaigns tab:** every campaign table gains Started, Finished, Pages played and Rating columns for admins. A draft that has never been published shows "—".
- **Admin tab:** a sortable table of people with columns Person, Creator, Live editor, Admin, Campaigns, In review, Approved, Last saved and Account, plus an "Add a person" form.
  - **Details:** choosing a person shows their access as checkboxes and their campaigns, with the numbers.
  - **Removing someone:** "Remove from the studio" needs a second click to confirm.
- **Publishing:** each environment's page acts on its own environment (owner's choice). The admin tool keeps its dev→prod publishing for campaigns written on dev.

## Consequences

- **Reach:** studio administration works from any signed-in admin's browser, with no AWS sign-in.
- **Cost:** about $0, all pay-per-use. The stats route reads at most 365 day partitions per call, and browsers cache the answer.
- **Risk:** admin powers are now on the internet. They're limited to studio levels and reading counts, behind Cognito sign-in and a server-side group check on every call. Nothing here deletes an account or any player data.
- **Publishing and archiving** are on the page too (0.70.0). Publishing to the other stage stays in the admin tool.

## Update (0.76.0): one campaigns table

Owner's decision (2026-12-21): "I want to be able to select multiple campaigns at once w/ buttons at the top of the table for things I can do with selected campaigns. It should be a single table. Filterable. sortable. It also needs to have the owner as a column. Instead of its own section, there should be a 'Status'"; "there should also be a needs fixes to go back to creator from admin"; "a tab that changes the columns to a monitoring table, so the admin/creators can see stats of their stories."

- The Campaigns tab is one table (`CampaignTable.tsx`) instead of the per-kind tables, To review and Published. The review and publishing buttons are toolbar actions on the ticked rows, and each runs once per row. The lifecycle is described in ADR 0007.
- Its Workflow and Monitoring views show the same rows. The analytics columns moved from Workflow to Monitoring, which adds completion, pages per run and a trend line. Monitoring has its own period select; the Admin tab keeps its own.
- The Admin tab's people table counts To review, Needs fixes, Ready to publish and Published.
- Creators see their own campaigns' numbers too: ADR 0013.


## Update (0.76.4): dev campaigns go on to prod

Owner's decision (2026-12-21): "I want campaigns in dev to be able to be upgraded to prod." Asked how, they chose: it arrives in prod's studio as **Ready to publish** (prod's admin publishes it after a last look), and only a campaign **already published on dev** can be sent.

- **On dev:** a **Send to prod…** toolbar action (admins; published rows only, never a built-in) calls `POST /v1/drafts/{id}/promote`. Dev's studio puts a `CampaignPromoted` event on **prod's** bus (dev and prod share one AWS account, `sharedAccount`; with separate accounts the route is off). The event carries a presigned link to the pack (an hour) and dev's image host URL. Nothing from prod is read or written by dev. The draft records `sentTo`, and the row shows "sent to prod".
- **On prod:** a `Promote` function (subscribed to `CampaignPromoted`) fetches the pack. It fetches each picture prod doesn't have yet from dev's public image host and checks it as an upload (WebP, size, hash). Then it stores the pack as a draft: **Ready to publish** (approved, with the creator's rights confirmation from dev), or **Needs fixes** with a note if prod's checks find problems. It records `sentFrom`, and the row shows "from dev". Sending again replaces the copy; a draft written on prod is never replaced. A refusal is logged; a failed fetch is retried (the shared dead-letter queue keeps what still fails).
- **Owner on prod:** accounts differ per stage, so the creator is found by email: a prod draft or creator request with that address. If none is found, the draft is held as `pending:<email>` and becomes theirs the first time they list their drafts on prod.
- The admin tool's `studio:publish --stage dev --to prod` still works. The page's publish dialog on dev now points to Send to prod instead of the command.

## Update (0.76.6): checks before replacing, and prod answers dev

The owner asked whether Send to prod checks what's already on prod. Prod's studio refused only on its own drafts. Nothing looked at what was live, and dev never heard back. Three changes:

- **Publishing over a live version warns.** The Publish confirm names each ticked campaign whose campaign ID is already live in this stage's catalog, and the date it went live. The page already holds the catalog for admins, so the studio still never reads commerce's data (ADR 0005). This covers a campaign published on prod by `studio:publish --to prod` that arrives from dev as a new draft.
- **Sending on again warns.** The Send to prod confirm names each campaign already sent, and when. A copy prod refused says why, so it isn't sent again unchanged.
- **Prod answers.** After handling a `CampaignPromoted`, prod's `Promote` function puts `CampaignPromotionResult` on **dev's** bus (shared account only): `ready`, `needs_fixes` (with the problem count) or `refused` (with the reason). Dev's `PromoteResult` function records it on the draft's `sentTo`, only if it answers the latest send (matched by the send's `at`). The row reads "ready on prod", "fixes on prod" or "refused by prod", with the reason in its tip. With no answer yet, it still reads "sent to prod".
