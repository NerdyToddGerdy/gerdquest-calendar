# Letters Before the Thaw: the February campaign

STATUS: outline approved by the owner (2026-12-03); pages written.

Campaign id `thaw` (content ids use the prefix `lt_`; the other seasonal campaigns are named for the story, `newyear` and `santa`, not the month). A **seasonal** campaign (#128): **28 pages** from February 1 to 28, and a **secret 29th page on February 29 in leap years only**. It can be started from February 1 until 7 days after its last page (March 7 in both kinds of year, see `SEASON_GRACE_DAYS`). Every run begins on February 1 and it comes back every year; earlier runs stay on the desk. Engine side: `season: { month: 2, label, leapDayPage: true }` on the catalog entry, `pageCount: 28`, and the pack carries 29 pages with the leap-day page last (`pageTotal` / `seasonPageCount` in `engine/campaign.ts`).

Winter post-riders, valentines, the last hard frost and the leap-day custom of old letters are public folklore. **Every named character, place, creature and plot beat here is original to GerdQuest Calendar.** Nothing here comes from any existing game, book, film or brand. Modern rules. No page text names a weekday or a hero ("you").

## Premise and tone

Cozy, gentle peril, a warm ending, like January. On the last night of February the Closing comes: a hard frost that seals Sallow Pass until next winter, so no post crosses the Larkmere valley for a year. This year the post sack was stolen on the way in: forty-odd letters (not only romance: a mother to a son, two old friends who stopped speaking, a grudge that wants to say sorry, a shy admirer, a child's drawing, a letter to oneself) were taken by **the Undelivered**, a thin figure in a coat sewn from unsent envelopes. Winter keeps whatever is left unsaid, and it has been collecting for a long time. You are the valley's winter post-rider and carry the sack that was recovered, which still holds twelve letters. Deliver them, one small story each, before the pass closes, then face the Undelivered on the last night.

Tone beats: warm kitchens, wax seals, lamplight on snow, snow-bound inns, small misunderstandings that a letter can mend. Peril is cold, wrong turns, stubborn guardians. Nobody is cruel; the Undelivered is lonely and a little sorry.

## Setting and places (all original)

- **Larkmere**, the valley; **Tallow Cross**, the market village where the post starts (Pennywick Post-House).
- **Hollin Bridge** (a toll troll-less bridge run by an old ferrier's family), **Greywater Mill** (a frozen millrace), **Crow's Rest** (a coaching inn full of snowed-in travellers), **Whistlestop Hut** (post-riders' waystation), **the Candlewood** (a wood where lamps hang in the trees), **Sallow Pass** and **the Closing Gate** at its top, **Last Light**, the pass-keeper's hut.
- The **thaw-bell** at the Gate rings on March 1 each year to open the pass again; the Undelivered wants it to stay silent.

## Recurring characters

Pennywick Post-House's Mistress **Tilda Ambry** (gives you the sack and the route), **Mother Brisk** of Crow's Rest, **Fitch** (a hound who follows the sack by smell, a companion at the shop pages), **Old Corwin Hale** at Last Light (keeps the Gate), the **Wren Sisters** (twins who sort the post by candle, rivals who never agree).

## Heroes (chosen at the start, modern rules)

Stat shape follows January (13 or 11 max health, atk 1-2, def 1-2, d8 weapon die; roughly one passive, two or three dice, one heal or reroll).

1. **Pip Fenwick, Post-Rider.** Born to the saddle, knows every stable on the route. Passive: Long Miles (+2 travel, physical). Brisk Gallop (addDie d6 attack/check, 2 per rest). Cold Hands, Warm Heart (addDie d10 damage, 1 per rest). Level 2: Spare Horse (reroll once per page). Level 3: Last Mile (heal d6+2, 1 per rest).
2. **Odalys Marrow, Sled-Dog Teamster.** Four dogs, one opinion. Passive: Trail Sense (+2 perception, travel). Whistle the Team (addDie d6 attack, 2 per rest). Mush! (addDie d8 damage, 2 per rest). Level 2: Pat on the Head (heal d6+2). Level 3: Lead Dog's Pick (reroll once per page).
3. **Wendell Thimble, Seal-Maker.** Wax, thread and an unshakable sense of what a letter wants. Passive: Fine Hand (+2 lore, social). Hot Wax (addDie d6 defense/check, 2 per rest). Stamp of Approval (addDie d8 attack/damage, 1 per rest). Level 2: Press It Shut (reroll once per page). Level 3: Sealed with a Kiss (heal d8+1, 1 per rest).
4. **Ione Vesper, Lamplighter.** Walks the Candlewood each dusk with a pole and a flame. Passive: Steady Light (+2 perception, lore). Spark (addDie d6 damage, 2 per rest). Lantern Ward (addDie d6 defense, check, 2 per rest). Level 2: Warm Glow (heal d6+2). Level 3: Burn Bright (addDie d10 damage, 1 per rest).

Each also has a concept blurb in January's voice (gentle, a little funny). Names, traits and blurbs are final-draft items for the content phase.

## The deliveries (core mechanic)

The sack holds **twelve letters**, three per week, each a side story. On the delivery page you choose how: **deliver it properly** (a check or a task, harder, pays more), **leave it with a neighbour** (easy, a little worse), or **keep it in the sack for now** (the letter stays on the sack and can be delivered on a later page of the same week; never failed outright). Every delivery sets a story flag, `lt_d_<letter>`, and the pages near the end read them.

How it uses existing features (the January `keep()` pattern in `newyear/days/index.ts`):

- Each week has a chain, `lt_w1` → `lt_w2` → ... built exactly like January's resolutions: the second and third deliveries of a week come in two versions (`requires` on the flag so far, `hideLocked` so only the one that applies shows), ending in `lt_week<N>_all`. Skipping one never blocks the story; it only breaks the chain.
- The ending uses those flags: page 28 (finale) and the epilogue read each `lt_d_<letter>` with `requires`/`hideLocked` options, so each delivered letter adds one warm line (the reply, a visit, a stove lit), and the number of full weeks delivered (0-4) chooses between the final scenes: the Undelivered is only seen off (0-1 weeks), is invited to the table (2-3), or is handed the last letter to read and keeps the thaw-bell ringing (all four). Nothing is ever a failure; there is always another way through.
- A letter-specific beat: each letter has a **who** (the recipient) whose own later cameo exists only if delivered, e.g. the shy admirer's reply arrives by pigeon on page 21 only if `lt_d_admirer`.

The twelve letters (names are working titles):

| Week | Letter | Gist |
|---|---|---|
| 1 | The Ferrier's Apology | An old grudge between two ferry families |
| 1 | A Child's Drawing | For a grandmother in Crow's Rest |
| 1 | The Baker's Valentine | Shy, anonymous, wax-smudged |
| 2 | Two Old Friends | They stopped speaking over a borrowed ladder |
| 2 | Letter to the Pass-Keeper | From his daughter, who is coming home |
| 2 | The Miller's Rhyme | A very bad poem, sincerely meant |
| 3 | To My Old Enemy | A rival's sorry, the hardest to deliver |
| 3 | A Mother's Mittens | A parcel and a note, for a lamplighter's boy |
| 3 | The Wren Sisters' Joint Letter | Each wrote half; neither knows |
| 4 | Letter to Yourself | Written by you, opened on page 25 |
| 4 | The Thaw-Bell Petition | Signed by the whole valley |
| 4 | The Undelivered's Own Letter | Found in the coat; for whoever opens it |

## The leap day (secret 29th page, leap years only)

On February 29 a **secret page** opens: the "Leap Letter". In folklore the extra day is borrowed time, so on it an old letter nobody ever posted (addressed to the hero, or to the whole valley) is delivered by the Undelivered, who has kept it for a long while. Gentle epilogue scene, a rare keepsake (the **Leap-day stamp**) and the achievement **The Borrowed Day** (secret, only in leap years). It never changes the main ending and nothing is lost in a year with no leap day. In an ordinary year the run finishes on page 28 and the closing card shows that day; it ends the next day with the campaign window (March 7 grace).

## Page plan (28 pages + the leap page)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | Pennywick Post-House: Tilda gives you the sack, the route and the Closing, the first letter is taken out | |
| 2-3 | Tallow Cross: first delivery (Ferrier's Apology), Fitch joins, Hollin Bridge | |
| 4-5 | A Child's Drawing at Crow's Rest, the Baker's Valentine, frozen millrace | |
| 6 | Whistlestop Hut | Rest, shop |
| 7 | Greywater Mill | **The Frost-Warden of the Mill**, week 1 boss |
| 8-12 | The Candlewood: lamps in the trees, Two Old Friends, the Pass-Keeper letter, the Miller's Rhyme, a snowed-in night | |
| 13 | Crow's Rest | Rest, shop, level-up 2 |
| 14 | The Hollow Sleigh Road | **The Hoar Stag** (a winter stag), week 2 boss |
| 15-19 | Higher: To My Old Enemy, a Mother's Mittens, the Wren Sisters' tangle, the ice-glazed switchbacks | |
| 20 | Last Light eve | Rest, shop, level-up 3 |
| 21 | The foot of the Gate | **The Closing Keeper**, week 3 boss |
| 22-26 | Through the snow: Letter to Yourself (opened on 25), the Petition, the Undelivered's coat, signs of the thaw | |
| 27 | The night before | Rest, shop |
| 28 | The Closing Gate: ring the thaw-bell | **The Undelivered** (final), warm ending, flags decide it |
| 29 (leap only) | The Leap Letter | secret epilogue, no fight |

Rests (shops) on 6, 13, 20, 27 the day before each boss, like January's havens. Level-ups on 13 and 20 (level 3 cap). Day-after-boss pages are quieter. Shops sell soups, mittens, a candle-lantern, spare seals (lt_ items below).

## Enemies and bosses (relative to January)

Ordinary foes sit at January's range (ac 10-12, toughness 3-5, hits 10-11, dmg 1-2): **Frost Sprite**, **Icicle Bat**, **Drift Wolf** (a hound of snow), **Chimney Crow**, **Hushing Snowman**, **Envelope Moth**. Bosses match January's stats so the balance tooling carries over:

| Boss | Page | Stats (ac / toughness / hits / dmg) | January equivalent |
|---|---|---|---|
| The Frost-Warden of the Mill | 7 | 12 / 6 / 12 / 3 | The Unwound Watchman |
| The Hoar Stag | 14 | 13 / 7 / 14 / 4 | The Wolf Moon |
| The Closing Keeper | 21 | 14 / 8 / 17 / 6 | The Doorwarden |
| The Undelivered | 28 | 15 / 10 / 19 / 8 | The Lingering Year |

The Undelivered's fight can be shortened or softened by delivered letters (a flag-gated opening line and, in a full-delivery run, a lighter first round), but never skipped.

## Items

Start items: ration x2, a wax candle (heal-light), a spare seal, a bundle of string. Shop items (lt_ prefix): **Hot Pea Soup** (heal d6+3), **Spiced Honey-Cake** (+1 attack page bonus), **Wax Seal** (slotDie d6 check/defense), **Candle-Stub** (slotDie d6 damage), **Post-Rider's Cloak** (body, +3 max health), **Fur-Cuff Mittens** (hands, +1 atk), **Spiked Boots** (feet, +1 dex +1 def), **Wool Hat** (head, +1 def +1 cha), and a trinket won at the end, **Thaw-Bell Clapper** (+1 wis +1 def, magical).

## Rewards (earned by play only)

- Keepsakes at 3 / 7 / 14 / 21 / 28 days: a sealed envelope, the post-rider's spare horseshoe (the weekly reroll), a dried valentine, a pass-keeper's key, the first thaw-drop. The **Leap-day stamp** is a bonus keepsake for finishing page 29.
- Looks: **Envelope paper** (cream, red-wax corner), **Frost-lace edge**, **Sealing-wax dice**. Tokens: **Postmark rim**, **Lantern-gold rim**, **Thaw-bell emblem**.
- Achievements: **The Pass Opens** (finish), **Every page on its day** (play every page of the year, 28 in an ordinary year and 29 in a leap year, each on its date at the desk), **Every letter delivered** (all twelve), **The Borrowed Day** (secret, the leap page), **Back next February** (runs in two different Februarys).

## Balance

`SIM_RUNS=200 SIM_CAMPAIGNS=thaw npm run sim`. See "Letters Before the Thaw" in `docs/balance/REPORT.md`.

## Decisions for the owner

1. **Campaign id `thaw`** (story-named, like `newyear` and `santa`) or `february`? Recommended: `thaw`.
2. **Twelve letters, three a week** (chains per week, four endings). Recommended: yes. Or fewer, bigger letters?
3. **Leap page**: a pure epilogue with its own keepsake and secret achievement. Recommended: yes, never required for the main ending.
4. **Keepsake milestones end at day 28** so they fit every year. Recommended: yes.
5. **Bosses match January's stats** for the balance tooling. Recommended: yes.

## As built (differences from the outline)

- **Endings.** Single-flag `requires` can't add up how many weeks were delivered, so the ending is built from four independent week blocks on page 28 (one warm or one gentler scene for each week's letters, 16 combinations), instead of four tiers. Each fully delivered week heals a little before the final fight, and week four adds a +1 roll. All twelve delivered is the achievement **Every letter delivered**. The leap page reads `lt_w4_all` for its closing line.
- **Letters.** Every letter has two ways to deliver (properly, with a check, or by leaving it with a neighbour; both count) and a "Carry it a little further" option that leaves it undelivered. There is no "come back to it later".
- **Pages.** Letters are on 2, 4, 5 (week 1), 9, 11, 12 (week 2), 16, 18, 20 (week 3) and 22, 23, 26 (week 4). Fights are on 3, 10, 17, 19, 24; bosses on 7, 14, 21, 28.
- **Leap page.** Page 29 has no month/day of its own (it falls on the 29th by offset). Its keepsake is an item (Leap-Day Stamp, a trinket); the secret achievement is **The Borrowed Day**.
- **Balance.** `enemyHealth` 1.1 (see `docs/balance/REPORT.md`).
