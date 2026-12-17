# Avatar Rank, seals and the share card

Avatar-only progression for the player's token. Heroes' levels, stats, health,
currencies, Virtue and abilities are never touched. Catch-up stays forgiving:
every page earns XP whenever it is played; playing on the day only adds extras.

## Where things live

- `packages/engine/src/engine/rankConfig.ts`: every tuning number.
- `packages/engine/src/engine/rank.ts`: the pure logic (XP, multiplier, seals,
  gold days, pauses, curve, unlocks, stickers, sanitize/merge).
- `Progress.rank` (`RankRecord`): the stored facts. It is saved and synced with the
  rest of the desk's progress, and merged across devices (completions unite,
  the earliest real completion wins, unlocks never shrink).
- `src/rank/`: the clock seam (`clock.ts`), the run adapter (`runPages.ts`) and the
  React context (`RankContext.tsx`, provided by `App.tsx`).
- `src/ui/rank/`: avatar ring, seals, toasts, reveals, welcome, pause controls,
  and the share card editor (lazy-loaded).
- Retune: edit `rankConfig.ts`, then run `npm run rank:days` for days-to-rank with
  1, 2 and 5 campaigns.

## Stored vs computed

Stored: one entry per completed page (`slot`, `page`, the page's dates, `at` =
completion time, `day` = the day it counted as after the grace period), gold
days, pauses, the gold seal design, the token frame, the card, and the
high-water mark of rank and unlock ids. Computed: XP, multipliers, rank and
title. A retune changes the numbers but can't lower the rank shown or take an
unlock away.

## Decisions (owner, 2026-12-17)

- Grace period: **60 minutes** after midnight counts for the day before.
- Name: **Rank** ("Rank 7 Pathfinder"); heroes keep "Level".
- Diminishing base XP: built behind `diminishing.enabled`, **off**.
- Back-levelling: saves record each page's date but not when it was completed,
  so existing pages earn base XP at a flat **1.15x** (12 XP), with **no
  retroactive seals**. They show as faint late seals. One welcome screen lists
  the rank and unlocks.
- Curve: `round(30 × n^1.8)`. The spec's L5 543 and L25 9,867 were rounded
  approximations; the formula gives 544 and 9,849. A two-campaign daily player
  reaches rank 5 on day 15, rank 10 on day 51 and rank 20 on day 175.

## Depends on the backend (not built here)

- **Server time.** Seals must come from server time so a device clock can't seal
  past days. `src/rank/clock.ts` is the seam (`setServerClock`). Until the
  backend supplies a trusted time, the device clock is used: the stored `day` never
  changes after the fact, but a player who sets their clock back before
  finishing a page could seal it. The backend should stamp `at` when it
  receives the completion and reject client-claimed times.
- **Authoritative completions.** The `RankRecord` is the data interface:
  completed pages with server timestamps, seal days, settings. A server copy can
  replace or validate the browser copy without changing the logic.
- **Reminder notifications** (opt-in "your page is waiting"): the hook is the
  nudge on the day page (`windowNudge`); delivery needs push or email from the
  backend.
- **Share card links**: shares carry the game's URL only; no per-card hosting.
