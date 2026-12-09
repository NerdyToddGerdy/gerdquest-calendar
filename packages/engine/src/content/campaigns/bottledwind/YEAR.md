# The Bottled Wind: the March campaign

STATUS: approved by the owner with every recommendation (2026-12-09), and written. Pages in `days/index.ts`, openings in `days/openings.ts`, heroes, enemies and items in `content.ts`, the catalog entry in `meta.ts`, scene art in `src/ui/scenes/bottledwind.tsx`. Changes made while writing it are listed under "Changes from the outline" at the end.

Campaign id `bottledwind` (content ids use the prefix `mw_`). A **seasonal** campaign (#129): **31 pages** from March 1 to 31. It can be started from March 1 until April 7 (7 days after the last page, `SEASON_GRACE_DAYS`). Every run begins on March 1 and it comes back every year; earlier runs stay on the desk. Engine side: `season: { month: 3, label: 'March event' }` on the catalog entry and `pageCount: 31`.

Spring winds, kite-flying, sowing by the wind, the equinox, and the old saying that March "comes in like a lion and goes out like a lamb" are public folklore. **Every named character, place, creature and plot beat here is original to GerdQuest Calendar.** Nothing comes from any existing game, book, film or brand. The luck-bringers are our own sprites, not leprechauns or any other borrowed creature. Modern rules. No page text names a weekday (the 1st falls on a different weekday every year) or a hero ("you").

## Premise and tone

Windy, bright and a little silly, with real peril in the first half and a gentle second half. It follows the proverb: **in like a lion, out like a lamb**. Pages 1–20 are blustery: loose shutters, rattling jars, angry gusts that got out. After the equinox boss on page 20 the days are longer than the nights, and the page text and art get lighter and calmer.

**Tetherby** is a town of kite-makers on the chalk downs. Every spring the winds come over the hill, and Tetherby sows its fields by them, sails its barges on them and flies its kites in them. This year nothing came. On the first of March the air is dead still: the kites hang limp, the windmills stand, and the seed won't scatter. Up on **Stillwater Knoll** lives **Hobb Cramwell**, a giant who has always hated storms, ever since one took the roof off his house when he was small. Last autumn he went round the hills with a sack of enormous jars and a pocketful of corks and bottled every wind he could catch, so nothing would ever blow his roof away again.

You are Tetherby's **wind-caller**, the one chosen each year to fly the first kite of spring. Go up the downs, find the seven jars he has hidden or lost, uncork them one at a time, and talk (or fight) your way to the giant's cellar. Each wind you let out changes the town a little: the mill turns, the barges move, the gulls come back. Hobb is not a villain, just frightened. The ending depends on how many winds come home and whether you can show him that a wind can be gentle.

## Setting and places (all original)

- **Tetherby**, the kite-makers' town; **the Spool Hall**, where the Kitewrights' Guild meets; **Long Meadow**, where the first-kite festival is flown.
- **Whirling Mill** (a windmill that hasn't turned in weeks), **Gull Reach** (the river wharf and its becalmed barges), **the Chalk Horse** (a giant horse cut into the hillside), **Ninefold Wood** (a beech wood where trapped breezes hide in the hollows), **the Weatherglass House** (an abandoned observatory full of instruments), **Stillwater Knoll** and **Hobb's Cellar** under it.

## Recurring characters

- **Mistress Ada Tarrow**, master of the Kitewrights' Guild: brusque, generous, and convinced the town will fail without its festival.
- **Oswin Pell**, the miller, who has started talking to his sails.
- **The Pennylucks**: thumb-sized sprites who live in coat buttonholes and pay their rent in luck (see below). They chatter, argue and count everything.
- **Hobb Cramwell**, the giant: enormous, nervous, very tidy. He labels his jars in a large careful hand.

## Heroes (chosen at the start, modern rules)

Same stat shape as January and February: 13 or 11 max health, Attack 1–2, Defense 1–2, a d8 weapon die. Roughly one passive, two or three dice, and one heal or reroll each.

1. **Ottoline Spindrift, Kite-Maker.** Paper, cane and string, and she has never met a gust she couldn't use. Passive: Read the Air (+2 perception, travel). Tail Snap (addDie d6 attack, 2 per rest). Updraft (addDie d6 defense/check, 2 per rest). Level 2: Mend the Spar (heal d6+2, 1 per rest). Level 3: High Flier (addDie d10 damage, 1 per rest).
2. **Cuthbert Sowell, Seed-Sower.** Sows by hand and by the wind, and is slightly lost without it. Passive: Broadcast (+2 physical, travel). Handful of Grit (addDie d6 attack/check, 2 per rest). Furrow Line (addDie d8 damage, 1 per rest). Level 2: Second Sowing (reroll once per page). Level 3: Spring Tonic (heal d6+3, 1 per rest).
3. **Nell Gannet, Barge Pilot.** Has steered Gull Reach in every wind but none, and is bored stiff. Passive: Steady Helm (+2 social, travel). Boathook (addDie d6 attack, 2 per rest). Hard About (addDie d6 defense, 2 per rest). Level 2: Tide Sense (reroll once per page). Level 3: Ship's Biscuit (heal d8+1, 1 per rest).
4. **Aldous Pennyfeather, Weather-Reader.** A pocket barometer and a theory for everything. Passive: Falling Glass (+2 lore, perception). Static Spark (addDie d6 damage, 2 per rest). Isobar (addDie d6 check/defense, 2 per rest). Level 2: Clear Spell (heal d6+2, 1 per rest). Level 3: Eye of the Storm (reroll once per page).

Each also gets a concept blurb in the January and February voice: gentle and a little funny. Names, traits and blurbs are final-draft items for the content phase.

## The seven jars (core mechanic)

Hobb bottled **seven winds**, and each jar is a small side story. When you find one, you choose how to open it:
- **Uncork it gently:** a check, harder, and the wind is grateful.
- **Smash it:** easy, but the wind comes out cross and a little damage goes with it.
- **Leave it corked:** for now, and the story goes on.

Every freed wind sets a story flag, `mw_wind_<name>`, and the town changes on the pages that follow (the mill turns, the barges move). The ending reads all seven.

| Page | Jar | The wind | What it brings back |
|---|---|---|---|
| 3 | The Sowing Jar | A warm south-westerly that smells of earth | The seed scatters; Long Meadow greens |
| 5 | The Mill Jar | A steady, stubborn breeze | Whirling Mill turns; bread again |
| 9 | The Gull Jar | A salt wind off the estuary | The gulls return to Gull Reach |
| 12 | The Barge Jar | A long, lazy following wind | The barges sail; the wharf is busy |
| 16 | The Bluster Jar | A bad-tempered squall (opening it is a fight) | The weathercocks spin; it apologises later |
| 22 | The Blossom Jar | A soft wind that carries petals | The orchards set fruit |
| 25 | The Kite Jar | The lifting wind the festival needs | Kites rise over Tetherby |

Built with the same pattern as February's letters: a flag per wind. The jars come in three pairs (sowing and mill, gull and barge, bluster and blossom) plus the Kite Jar alone. The second jar of a pair is written in two versions (`requires` on the first wind, `hideLocked`), so `mw_pair<n>_all` is set only when both winds of a pair are free. Page 30 reads the pairs and the kite before the fight, and page 31 reads them again, one block each. The Bluster Jar opens itself as a fight: the squall gets out whether you win or lose, and winning only decides its mood. Leaving a jar corked is never a failure. Hobb has it on his shelf on page 30, and if a plea there succeeds, the wind comes out and counts as freed.

## Luck tokens: the Pennylucks

The issue asks for "small carried luck you can spend on a reroll". Here it is a new consumable: a **Lucky Button**, which rerolls one d20 and keeps the new result. Pennylucks hand them out as rent, as rewards and as apologies.
- You start with 1 and can carry at most 3.
- You get more on 4 pages: 4, 10, 18 and 24 (a Pennyluck's errand or a riddle), and some shops sell them.
- **Engine work:** items have no reroll effect today (abilities do). This needs a new item kind, `{ kind: 'reroll' }`, usable on a pending roll, with tests. It's small and every campaign could use it later.

## Page plan (31 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | Spool Hall: no wind on festival morning; Ada Tarrow names you wind-caller; a jar rolls down from the Knoll | |
| 2–5 | Tetherby in a dead calm: the Sowing Jar (3), the first Pennyluck (4), the Mill Jar (5) | |
| 6 | The Spool Hall at dusk | Rest, shop |
| 7 | Whirling Mill | **The Rusted Weathercock**, week 1 boss: an iron rooster that grew wild when the wind stopped |
| 8–12 | Down to Gull Reach: becalmed barges, the Gull Jar (9), a Pennyluck's errand (10), the Barge Jar (12) | |
| 13 | The Lock-Keeper's cottage | Rest, shop, level-up 2 |
| 14 | The Chalk Horse | **The Gust-Hound**: a wind that escaped a cracked jar and turned feral, week 2 boss |
| 15–18 | Ninefold Wood and the Weatherglass House: the Bluster Jar (16, a fight), trapped breezes, a Pennyluck's riddle (18) | |
| 19 | The Weatherglass House at night | Rest, shop, level-up 3 |
| 20 | The Equinox | **The Long-Night Heron**: a grey heron of dusk that wants the nights to stay long, the equinox boss. From here the days are longer: lighter art and calmer text |
| 21–25 | Out like a lamb: the orchards, the Blossom Jar (22), a Pennyluck's last favour (24), the Kite Jar (25) | |
| 26 | The farm below the Knoll: the farmer's wife remembers Hobb | |
| 27 | The hay-loft at the farm | Rest, shop |
| 28–29 | Into Hobb's Cellar: shelves of labelled jars and cork mites on the stair (a check, not a fight), then the giant's little house with its nailed-down roof | |
| 30 | The Cellar | **Hobb Cramwell, the Jar-Giant** (final). Each freed wind softens the fight (a heal or +1 to a roll); leaving them all corked makes it hardest. Never skipped |
| 31 | Long Meadow | The first-kite festival: epilogue, no fight. Each freed wind adds one line; Hobb flies a kite |

Rest pages are the day before each of the first three bosses (6, 13, 19). The last rest is on 27 with two quiet pages before the giant, which is January's shape. Level-ups on 13 and 19 (level 3 cap). The page after a boss is quieter.

## Enemies and bosses (relative to January)

Ordinary foes sit at January's range (ac 10–12, toughness 3–5, hits 10–11, dmg 1–2), two at a time: **Draught Imp** (page 2), **Reach Rook** (11), **Bluster Squall** (16, out of the Bluster Jar), **Weathervane Wasp** (17), **Kite Ghost** (23, a lost kite that flies itself). The bosses match January's stats so the balance tooling carries over:

| Boss | Page | Stats (ac / toughness / hits / dmg) | January equivalent |
|---|---|---|---|
| The Rusted Weathercock | 7 | 12 / 6 / 12 / 3 | The Unwound Watchman |
| The Gust-Hound | 14 | 13 / 7 / 14 / 4 | The Wolf Moon |
| The Long-Night Heron | 20 | 14 / 8 / 17 / 6 | The Doorwarden |
| Hobb Cramwell, the Jar-Giant | 30 | 15 / 10 / 19 / 8 | The Last Stroke of the Old Year |

The equinox boss falls on page 20 (March 20), the usual date of the equinox (it moves between the 19th and 21st). The text says "the night the day and dark are even", never a fixed astronomical claim.

## Items

- **Start items:** ration ×2, one Lucky Button, a ball of kite string, a pocket barometer (slotDie d4 check).
- **Shop items** (`mw_` prefix):
  - **Hot Cross Bun:** heal d6+3.
  - **Ginger Snap:** +1 Attack, page bonus.
  - **Lucky Button:** the reroll token.
  - **Kite String:** slotDie d6 check/defense.
  - **Spinning Top:** slotDie d6 damage.
  - **Oilskin Coat:** body, +3 max health.
  - **Kite-Flyer's Gloves:** hands, +1 Attack.
  - **Wellingtons:** feet, +1 dex, +1 Defense.
  - **Windproof Cap:** head, +1 Defense, +1 cha.
- **Trinket** won at the end: **Hobb's Last Cork** (+1 wis, +1 Defense, magical).

## Rewards (earned by play only)

- **Keepsakes** at 3 / 7 / 14 / 21 / 31 days. March always has 31 days, so every year reaches all of them.
  - A sprig of first clover.
  - A Pennyluck's brass button: the free weekly reroll keepsake.
  - A weathercock's tail feather.
  - A heron's grey plume.
  - The first kite's tail ribbon.
- **Looks:** **Kite-paper** (paper), **Bunting edge** (edge), **Brass-button dice** (dice).
- **Tokens:** **Weathervane rim**, **Equinox rim** (half dark, half light), **Corked-jar emblem**.
- **Achievements:**
  - **The winds come home** (finish).
  - **Every page on its day** (all of March 1–31, each on its date at the desk).
  - **Every wind uncorked** (all seven jars freed).
  - **Back next March** (runs in two different Marches).

## Balance

`SIM_RUNS=200 SIM_CAMPAIGNS=bottledwind npm run sim`. `enemyHealth` 1.0: the finale kills 10.5% of runs (January 10.0%, February 9.0%). See "The Bottled Wind" in `docs/balance/REPORT.md`.

## Decisions for the owner (all approved as recommended)

1. **Campaign id `bottledwind`**, story-named like `newyear` and `thaw`, with content prefix `mw_`. Recommended: yes.
2. **Seven jars**, each with three ways to open it, and the ending built from the freed winds (February's pattern). Recommended: yes.
3. **Luck tokens as a new consumable item (Lucky Button), carry at most 3.** This is a small engine change that any campaign could use later. Recommended: yes. The alternative is no engine work: make the luck an ordinary +d6 check die and drop the reroll.
4. **Bosses on 7, 14, 20 (the equinox) and 30, with page 31 as the festival epilogue.** That follows January's shape, with the third boss moved a day earlier to land on the equinox. Recommended: yes.
5. **Tone: "in like a lion, out like a lamb".** Blustery and perilous up to the equinox, gentle afterwards. Recommended: yes.
6. **Hobb is frightened, not wicked.** The final fight is real, but the ending is reconciliation, like February's Undelivered. Recommended: yes.

## Changes from the outline

Made while writing and balancing it:

1. **The last rest moved from page 26 to 27,** and the cork mites on the cellar stair became a check instead of a fight. With the rest on 26 and a fight on 28, the giant killed 18% of runs. January's shape (rest on 27, two quiet pages, then the boss) brings that down to 10.5% at `enemyHealth` 1.0.
2. **Thistledown Swarm and the Cork Mite fight were dropped.** The **Bluster Squall** (the Bluster Jar's two squalls) was added, so the Bluster fight has two foes and doesn't count as a boss.
3. **The Bluster Jar's squall gets out whether you win or lose,** and a successful plea to Hobb on page 30 frees any corked winds. So "Every wind uncorked" is reachable in every run.
4. **The ending reads the jars in pairs** (three pairs and the Kite Jar), February's pattern of weekly blocks, rather than one line per wind.
5. **The seasonal style suite** now lets the third boss fall on page 20 or 21 (`tests/campaigns/seasonal.test.ts`).
6. **Start items:** two rations, a Lucky Button, a ball of kite string and a pocket barometer. The barometer is a d4 check item that the shop at the Weatherglass House also sells.
