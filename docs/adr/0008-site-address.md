# ADR 0008: The site's own address

- Status: Accepted
- Date: 2026-12-13
- Supersedes the hosting part of ADR 0002 (GitHub Pages). Builds on ADR 0004/0005 (one stack per service), ADR 0006 (dev branch)

## Context

The site has lived at `nerdytoddgerdy.github.io/gerdquest-calendar/` on GitHub
Pages. ADR 0002 listed what that costs us: no security headers, no root
`robots.txt`/sitemap, and an origin shared with every other project site of
that account, which could read the game's saves and sign-in tokens from
local storage. The owner has `nerdygerdy.net` in Route 53, in the same AWS
account as the backend; its landing page is GitHub Pages
(`nerdy-gerdy-games`).

## Decision

1. **`calendar.nerdygerdy.net`**, not `nerdygerdy.net/calendar`. A subdomain
   is its own origin, so the game's storage, service worker and headers are
   its own; and the landing page and the main domain's records stay as they
   are. The only change to the zone is the `calendar` record.
2. **CloudFront + S3 in a `site` stack per stage**: a free public certificate
   (DNS-checked, renews itself), a private bucket behind origin access
   control, PriceClass_100, a CloudFront Function for folder addresses, and a
   response headers policy (HSTS, nosniff, `SAMEORIGIN`, referrer policy). A
   content security policy is left for later: it needs care around Cognito,
   the APIs and the image host. The cost guardrail allows CloudFront here, as
   it does for the image host: pay per request, no fixed monthly cost.
3. **Deploy without keys**: the FE deploy (`pages.yml`) trades a GitHub OIDC
   token for `gerdquest-prod-site-deploy`, which trusts only the
   `github-pages` environment (main only) and can only upload to this bucket
   and invalidate this distribution. Hashed files (`assets/`, `packs/`) are
   cached for a year; everything else is revalidated.
4. **Carrying saves over**: local storage belongs to an origin, so campaigns
   played at the old address don't follow. The old address keeps serving the
   same game, built with `VITE_MOVED_TO`, and shows a notice that packs the
   desk into a save code in the new address's fragment
   (`/play/#carry=GQC2…`). Browsers never send the fragment to a server. The
   new address removes it from the address bar at once and asks before
   importing (the normal import path, which asks again before replacing a
   run). Accounts need nothing: signing in restores their saves.
5. **Both addresses are valid origins** (CORS, sign-in return URLs) during
   the move; the old one is removed later.
6. **A dev site at `dev.calendar.nerdygerdy.net`**: the same stack for the dev
   stage, uploaded by `site-dev.yml` on every merge into `dev` from the `dev`
   environment. It's a production build with the dev backend's settings
   (`vite build --mode development`), kept out of search engines
   (`X-Robots-Tag: noindex` and a robots.txt that blocks everything). It
   replaces "no FE dev deploy": changes can be tried on a real address, with
   real sign-in, before a release.

## Consequences

- Prod's FE now depends on the site stack; `npm run dev` still runs the site locally.
- The old GitHub Pages deploy stays until the old address is retired, then
  goes (with its origin in `config.ts`).
- Update, 2026-12-15 (0.73.0): the old address is no longer deployed. Its last
  deploy, the "moved" notice that carries campaigns over, stays served until
  GitHub Pages is switched off; its origin stays in `config.ts` until then.
- Very large desks (codes over a million characters) can't travel in a link;
  the notice then points to Export all and Import.
