# The Fool's Errand: the April campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet. Once it's approved, the pages go in `days/index.ts`, openings in `days/openings.ts`, heroes, enemies and items in `content.ts`, the catalog entry in `meta.ts`, and scene art in `src/ui/scenes/foolserrand.tsx`, as in March.

Campaign id `foolserrand` (content ids use the prefix `fe_`). A **seasonal** campaign (#130): **30 pages** from April 1 to 30. It can be started from April 1 until May 7 (7 days after the last page, `SEASON_GRACE_DAYS`). Every run begins on April 1, and it comes back every year; earlier runs stay on the desk. Engine side: `season: { month: 4, label: 'April event' }` on the catalog entry, and `pageCount: 30`.

April Fools' morning pranks, the "noon rule" (a prank after midday makes a fool of the prankster), April showers, the cuckoo as spring's herald, and spring flower fairs are public folklore. **Every named character, place, creature and plot beat here is original to GerdQuest Calendar.** Nothing comes from any existing game, book, film or brand. The trickster is our own spirit, not a jester, Puck, Loki or any other borrowed figure. Modern rules. No page text names a weekday (the 1st falls on a different weekday every year) or a hero ("you").

## Premise and tone

Silly, warm and rainy, with low stakes that rise gently. The month is a puzzle box: things aren't what they seem, and a sharp eye is worth more than a sharp blade. Page 1 is a prank on the player, harmless and funny. After that, a few pages a week lie a little, and seeing through them pays off. Spring showers build all month to the **Bloom Fair** on the last day.

**Mumblecombe** is a market town on the river Dimble, known for its clockmakers, its geese and its flower fair. On the morning of April 1st everyone wakes up in someone else's life. The baker is up the bell tower, the mayor is minding the geese, the schoolmistress is shoeing horses, and every one of them answers to the wrong name and wears the wrong face. That's the work of **Wrongfoot**, a long-shanked spirit in mismatched boots who comes to town each April 1st to play one good prank and leave by noon. This year he stayed past noon. By the old rule, a prank kept up after midday turns back on the prankster, and now Wrongfoot is stuck in it too. He can't remember which way round anything goes, his own face included, and the swaps spread a little more each day.

You're the one person in Mumblecombe who woke up as yourself, or very nearly. Sort the town out, swap by swap. Learn to tell when the town, or the page, is fibbing. Then find Wrongfoot before the Bloom Fair, and put the last swap right: his own.

## Setting and places (all original)

- **Mumblecombe**, the market town; **the Tilted Clock**, the town clock, which runs backwards now; **Gander Green**, where the geese are kept; **the Hatband Inn**.
- **The Dimble**, the river, with **Puzzle Bridge** (it isn't always in the same place); **the Sleeves**, a maze of hedged lanes; **Mudlark Mill**; **Mardle's Glasshouses**, where the fair flowers are grown; **Gumboot Hill** and the old **Fool's Barrow** on top of it, where Wrongfoot sleeps the other 364 days.

## Recurring characters

- **Mayor Agatha Thistlewaite**, now minding geese and quite enjoying it. She doesn't want to be sorted back.
- **Old Lumm**, the bell-ringer, who has been the baker since the 1st and is burning everything.
- **Kettle**, a goose who may or may not be the town clerk.
- **Wrongfoot**: tall, thin, his laugh always half a beat late. He isn't cruel, just careless, and frightened of being stuck as nobody.

## Heroes (chosen at the start, modern rules)

Same stat shape as January to March: 13 or 11 max health, Attack 1–2, Defense 1–2, a d8 weapon die. Roughly one passive, two or three dice, and one heal or reroll each. April's passives lean on **perception** and **social**, because spotting tricks is the month's skill.

1. **Hester Crake, Town Crier.** Has read out every notice in Mumblecombe for twenty years, and knows when one is wrong. Passive: Hear Ye (+2 social, perception). Big Bell (addDie d6 attack, 2 per rest). Clear the Square (addDie d6 defense, 2 per rest). Level 2: Throat Lozenge (heal d6+2, 1 per rest). Level 3: Read It Again (reroll once per page).
2. **Ambrose Quillet, Clockmender's Apprentice.** If it ticks, he can tell you what's wrong with it, and lately everything ticks wrong. Passive: Tick and Tock (+2 lore, tech). Mainspring (addDie d6 damage, 2 per rest). Escapement (addDie d6 check/defense, 2 per rest). Level 2: Wind Back (reroll once per page). Level 3: Oil and Rest (heal d6+3, 1 per rest).
3. **Fennel Dray, Goose-Girl.** Fears nothing, because she has met geese. Passive: Herder's Eye (+2 perception, travel). Crook Hook (addDie d6 attack/check, 2 per rest). Honk (addDie d8 damage, 1 per rest). Level 2: Mud Pack (heal d6+2, 1 per rest). Level 3: Flock Sense (addDie d10 defense, 1 per rest).
4. **Linnet Mardle, Stage Conjurer.** Knows every trick, because she does most of them herself. Passive: Seen That One (+2 perception, lore). Sleight (addDie d6 check, 2 per rest). Flash Paper (addDie d6 damage, 2 per rest). Level 2: Ta-da (reroll once per page). Level 3: Ribbon from the Sleeve (heal d8+1, 1 per rest).

Each also gets a concept blurb in the January to March voice: gentle and a little funny. Names, traits and blurbs are final-draft items for the content phase.

## Core mechanic: the swaps

Wrongfoot's prank made **eight swaps** that matter, in **four pairs**, one pair a week. Each swap is a small "who's really who?" scene with three ways through:
- **Ask the right question:** a social check. The real baker knows how long the bread proves; the false one guesses.
- **Spot the tell:** a perception check. Somebody's wearing the wrong apron, or a goose is writing in ink.
- **Play along:** no check. The swap stays, you get a laugh and a small reward, and the story goes on.

Each sorted swap sets a story flag, `fe_swap_<name>`, and the town changes on the pages after it (the clock runs forward again, the bread stops burning). The pairs work like the March jars: the second swap of each pair comes in two versions (`requires` on the first, `hideLocked`), so `fe_pair<n>_all` is set only when both are sorted. The final fight and the epilogue read the four pairs.

| Pages | Pair | The swaps |
|---|---|---|
| 3, 5 | The bell and the bread | Old Lumm the bell-ringer ↔ Mistress Budge the baker |
| 9, 11 | Mayor and goose | Mayor Thistlewaite ↔ Kettle the goose (the goose is very good at being mayor) |
| 16, 18 | Ferry and forge | The ferryman ↔ the blacksmith (every boat is now horseshoe-shaped) |
| 22, 24 | The cuckoo and the clock | The town clock's cuckoo ↔ a real cuckoo (spring won't come on time) |

Playing along is never a failure. The Mayor in particular may ask to stay a goose, and the epilogue lets her.

## Truth or trick: the pages that lie

About once a week, a page **opens with Wrongfoot's version of the day**: "The bridge has washed away", "The fair is cancelled", "Your purse is empty". Each has an optional **Look again** option, a wisdom or intellect check tagged `perception`:
- **Success:** you see through it. The truth band gives a small reward (coin, a Bun, or a +1 page bonus) and sets `fe_trick_<n>`.
- **Failure:** you believe it and take the long way. It costs nothing but time: a few lines of rain, never damage or coin.

There are four tricks, on pages 2, 10, 17 and 23. An achievement waits for all four. No engine work is needed: these are ordinary options, bands and flags.

## Page 1: the prank

You wake up in the hen-house, wearing the vicar's hat and holding a sign that says KICK ME (GENTLY). Every option is funny and none costs anything. "Check your purse" finds it empty, then finds the coins in your own left boot a line later. It ends with the town crier (or Hester herself, if you chose her) reading out the morning's notice, upside down.

## Page plan (30 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | The prank: the hen-house, the hat, the purse in the boot; the whole town swapped | |
| 2–5 | Mumblecombe: trick 1 (2), the bell (3), Gander Green (4), the bread (5) | |
| 6 | The Hatband Inn | Rest, shop |
| 7 | The Tilted Clock | **The Topsy Gander**, week 1 boss: Kettle's terrible brother, swapped with a stone gargoyle, now a goose made of stone |
| 8–12 | The town hall and the Sleeves: the Mayor (9), trick 2 (10), the goose (11), a hedge-lane maze (12) | |
| 13 | The vicarage kitchen | Rest, shop, level-up 2 |
| 14 | Puzzle Bridge | **The Lookalike**, week 2 boss: a fetch made from a dropped mirror that wears your face and fights like you |
| 15–19 | The river: Mudlark Mill, the ferry (16), trick 3 (17), the forge (18), the river in spate (19) | |
| 20 | The ferryman's hut | Rest, shop, level-up 3 |
| 21 | The Glasshouses | **The Grand Cuckoo**, week 3 boss: the clock's cuckoo grown huge on real spring, laying other people's lives in the wrong nests |
| 22–25 | The clock and the cuckoo (22, 24), trick 4 (23), the fair flowers bloom early or not at all (25) | |
| 26 | The Mardle glasshouse bothy | Rest, shop |
| 27–28 | Gumboot Hill in the rain, then Fool's Barrow: Wrongfoot's mixed-up hoard of swapped things (a check, not a fight) | |
| 29 | Fool's Barrow | **Wrongfoot, the Turnabout** (final). Each sorted pair softens the fight (a heal or +1 to a roll), each trick seen through gives one reroll, and no pairs sorted makes it hardest. You fight to put him back to himself, not to beat him. Never skipped |
| 30 | Gander Green | The Bloom Fair: epilogue, no fight. Each pair adds a line; Wrongfoot judges the flower show and gets it wrong on purpose |

Rest pages fall the day before each of the first three bosses (6, 13, 20). The last rest is on 26, with two quiet pages before the final boss on 29, which is January's shape. Level-ups come on 13 and 20 (level 3 cap). The page after each boss is quieter.

## Enemies and bosses (relative to January)

Ordinary foes sit at January's range (ac 10–12, toughness 3–5, hits 10–11, dmg 1–2), two at a time: **Mixed-Up Mutt** (page 4, a dog that thinks it's a cat), **Hedge Hare** (12), **Mud Imp** (19), **Glasshouse Snapdragon** (25). The bosses match January's stats so the balance tooling carries over:

| Boss | Page | Stats (ac / toughness / hits / dmg) | January equivalent |
|---|---|---|---|
| The Topsy Gander | 7 | 12 / 6 / 12 / 3 | The Unwound Watchman |
| The Lookalike | 14 | 13 / 7 / 14 / 4 | The Wolf Moon |
| The Grand Cuckoo | 21 | 14 / 8 / 17 / 6 | The Doorwarden |
| Wrongfoot, the Turnabout | 29 | 15 / 10 / 19 / 8 | The Last Stroke of the Old Year |

## Items

- **Start items:** ration ×2, a Lucky Button (March's reroll token, no new engine work), and a folded umbrella (slotDie d4 defense).
- **Shop items** (`fe_` prefix):
  - **Simnel Slice:** heal d6+3.
  - **Sherbet Lemon:** +1 Attack, page bonus.
  - **Lucky Button:** the shared reroll token.
  - **Spyglass:** slotDie d6 check (perception rolls).
  - **Whoopee Cushion:** slotDie d6 damage. Silly, and it works.
  - **Rain Cape:** body, +3 max health.
  - **Odd Socks:** feet, +1 dex, +1 Defense.
  - **Pocket Watch (running backwards):** trinket, +1 int.
  - **Daffodil Buttonhole:** head, +1 cha, +1 Defense.
- **Trinket** won at the end: **Wrongfoot's Left Boot** (+1 wis, +1 Defense, magical; it always fits the wrong foot).

## Rewards (earned by play only)

- **Keepsakes** at 3 / 7 / 14 / 21 / 30 days:
  - The vicar's hat.
  - A stone goose feather.
  - A cracked hand-mirror.
  - A cuckoo's egg (it ticks).
  - A Bloom Fair rosette.
- **Looks:** **Rain-streaked** (paper), **Bunting of odd socks** (edge), **Back-to-front dice** (dice; the pips are mirrored).
- **Tokens:** **Upside-down rim**, **Cuckoo-clock rim**, **Odd-boot emblem**.
- **Achievements:**
  - **Right way round** (finish).
  - **Every page on its day** (all of April 1–30, each on its date at the desk).
  - **Nobody's fool** (see through all four tricks).
  - **All sorted** (sort all eight swaps; a successful plea on page 29 sorts any left, as in March, so it's reachable in every run).
  - **Back next April** (runs in two different Aprils).

## Balance

Same targets as January to March: the finale kills about 10% of runs at `enemyHealth` 1.0. Checked with `SIM_RUNS=200 SIM_CAMPAIGNS=foolserrand npm run sim` and written up in `docs/balance/REPORT.md`. The tricks' failures cost nothing, so they don't move the numbers.

## Decisions for the owner

1. **The title.** "Fool's Errand" is also the title of a well-known fantasy novel. Titles can't be owned, and the phrase is a common idiom, but our rule is that nothing should look borrowed. Recommended: rename it **All Fools' Morning** (id `allfools`, prefix `af_`). Or keep **The Fool's Errand** (id `foolserrand`, prefix `fe_`, as drafted here).
2. **Eight swaps in four pairs**, each with three ways through, and the ending built from the pairs (March's pattern). Recommended: yes.
3. **Four lying pages ("Truth or trick")** whose failures cost only time, never coin or health. Recommended: yes. The alternative is to drop them and keep only the swaps.
4. **Bosses on 7, 14, 21 and 29, with page 30 as the Bloom Fair epilogue.** January's shape for a 30-day month. Recommended: yes.
5. **No engine work**: April reuses March's Lucky Button and the flag patterns. Recommended: yes.
6. **Wrongfoot is careless, not wicked.** The final fight is to put him back to himself, and the ending is a pardon. Recommended: yes.
7. **The Mayor may stay a goose** if the player plays along with her swap. Recommended: yes.
