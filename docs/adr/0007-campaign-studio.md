# ADR 0007: Campaign studio

- Status: Accepted
- Date: 2026-12-12
- Builds on: ADR 0003 (pages as separate entries), ADR 0004/0005 (one service per stack), ADR 0006 (dev branch)

## Context

Campaigns were written by hand as TypeScript or pack JSON and published with
`npm run pack:upload`. The owner wants a visual creator: characters, the
weekday a campaign starts on, an image and text per day, the action each page
asks for, and achievements with their unlock points. The owner and a few
invited creators use it; players never see it.

## Decision

1. **The studio writes the existing pack format.** A draft is a campaign pack
   (engine `packSchema`), checked by the same code the app runs. Pack format 3
   adds what the studio needs: `Day.image`, `HeroDef.image` and
   `EnemyDef.image` (a campaign's own heroes and foes, shown in place of the
   drawn portrait), and `CampaignEntry.achievements`.
2. **Images are content-hashed keys on our own host.** A pack may only
   name `img/<sha256>.webp`; the app joins it to `VITE_ASSETS_URL`. A pack can
   never point the game at an outside URL. The browser resizes to WebP (at most
   1 MB) before upload; the server checks the hash, size and WebP header.
3. **A `studio` service of its own** (ADR 0005): table, private drafts bucket,
   assets bucket behind CloudFront (origin access control), one Lambda, one
   HTTP API. CloudFront is the one exception to the "no CloudFront" guardrail:
   pay per request, no fixed cost.
4. **Access levels are Cognito groups**, each including the ones before it (`studioAccess` in api-types; levels added 2026-12-14, 0.66.0):
   - `creators` may keep drafts and upload images;
   - `editors` (Live editor) also edit the game's live campaigns (ADR 0011);
   - `owners` (Admin) may do everything, including review.

   Membership is set only by an admin (`npm run studio:invite -- <email> [--editor | --admin]`). The API reads `cognito:groups` from the verified access token.
5. **Review, then publish by the owner's own sign-in.** Saving never fails on
   problems; submitting needs none, and the creator's confirmation that they
   have the rights to publish it (`submitDraftSchema`; the
   statement's version and time are kept on the draft as `rights`, with
   whether it uses AI-generated art, which may only be published free:
   `studio:publish` refuses it without `--free`); an owner
   approves or sends back with a note; any later save puts the draft back to `draft`, so what is published is
   what was approved. `npm run studio:publish` then does what `pack:upload`
   does. The studio service never writes commerce's bucket or table.

   **Lifecycle (0.75.0):** `draft → submitted` (Needs review) `→ in_review`
   (an admin opened it, `POST …/review`) `→ approved` (Ready to publish) `→
   published → taken_down`. An admin may send it back from review as
   `needs_fixes`, with a note, and it stays that way through saves until its
   creator sends it again. Once commerce has published or archived it, an
   admin records that here (`POST …/published`, `POST …/taken-down`; the page
   and `studio:publish` do this themselves), so its creator sees the real
   status. `published` keeps the live version while a newer one is written.
6. **The creator page is its own entry** (`create/index.html`, ADR 0003), never
   loaded by the game. Its sections: campaign (title, rules, start weekday,
   year, weekend pages, card look), characters, foes and goods, days (a
   calendar on real weekdays; per day text, picture, background and the
   action: story, combat, dogfight, shop, rest or explore with hidden finds
   placed on the picture), achievements, and check and send. Drafts save as
   you type (1.5 s after the last change, with a copy in this browser).
7. **Play-test in the real game, in a frame.** The engine's content registry
   keeps an id once it has it, so a draft can't be registered twice in one
   page: the play-test frames the game page itself (`play/?playtest`; no
   second entry, so players download nothing more), reloaded for every run, with the draft
   registered as `studio-playtest`. Before any game code runs, the game page,
   seeing it is framed with `?playtest`, swaps its `localStorage`/`sessionStorage` for in-memory ones and sets a
   play-test flag that turns off the account, counts and feedback, so
   nothing reaches the player's desk. Every day is open at first; the creator
   picks which day "today" is, and the frame's size (phone, tablet, desktop).
   (Until 0.55.0 it was a simplified view over the reducer in a Web Worker.)
8. **Testers by email.** A draft's creator, or an owner, shares it with up to
   20 email addresses. Anyone signed in may list and read the drafts shared
   with their own verified address, and nothing else; the studio learns that
   address with Cognito `GetUser` on the caller's own token, so it needs no
   access to identity's user pool (ADR 0005). Testers see the latest saved
   draft, read-only, without the review note or the other testers. Sharing
   doesn't change the revision, so it never undoes a review.

## Consequences

- Uploaded images are public by URL from the moment they are uploaded, even if
  the campaign is never published. Creators are told so.
- Images are never deleted by the API (a published campaign may show them).
- Pictures are not in the offline cache (they come from another origin):
  offline, a page shows its drawn background and a hero or foe its drawn
  portrait instead.
- An invited creator's drafts are deleted with their account (`DELETE /v1/me`);
  their images stay, as they hold no personal data. AccountsMerged moves drafts
  to the joined account; group membership is not moved (re-invite if needed).
- Tester addresses are personal data kept with the draft: they go when the
  creator removes them, when the draft is deleted, or when the tester deletes
  their account (`DELETE /v1/me`). The privacy page says so.
- Creator-made campaigns follow PRINCIPLES: original content only, and nothing
  sold inside a campaign. The terms say so before the creator page opens.
