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
4. **Creators are a Cognito group.** `creators` may keep drafts and upload
   images; `owners` also review. Membership is set only by the owner
   (`npm run studio:invite`); the API reads `cognito:groups` from the verified
   access token.
5. **Review, then publish by the owner's own sign-in.** Saving never fails on
   problems; submitting needs none; an owner approves or sends back with a
   note; any later save puts the draft back to `draft`, so what is published is
   what was approved. `npm run studio:publish` then does what `pack:upload`
   does. The studio service never writes commerce's bucket or table.
6. **The creator page is its own entry** (`create/index.html`, ADR 0003), never
   loaded by the game. Its sections: campaign (title, rules, start weekday,
   year, weekend pages, card look), characters, foes and goods, days (a
   calendar on real weekdays; per day text, picture, background and the
   action: story, combat, dogfight, shop, rest or explore with hidden finds
   placed on the picture), achievements, and check and send. Drafts save as
   you type (1.5 s after the last change, with a copy in this browser).
7. **Play-test in a worker.** The engine's content registry keeps an id once
   it has it, so a draft can't be registered twice in one page. The play-test
   runs the real reducer in a Web Worker, a fresh engine for every run, from
   day 1 with every day open. Nothing is saved to the player's desk.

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
- Creator-made campaigns follow PRINCIPLES: original content only, and nothing
  sold inside a campaign. The terms say so before the creator page opens.
