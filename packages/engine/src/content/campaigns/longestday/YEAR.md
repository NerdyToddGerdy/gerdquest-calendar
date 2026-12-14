# The Longest Day: the June campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet. Once it's approved, the pages, content, catalog entry and scene art go where March's did.

Campaign id `longestday` (content ids use the prefix `ld_`). A **seasonal** campaign (#132): **30 pages** from June 1 to 30, open to start until July 7 (`SEASON_GRACE_DAYS`). Every run begins on June 1, and it comes back every year. Engine side: `season: { month: 6, label: 'June event' }`, and `pageCount: 30`.

Midsummer, the solstice, fireflies, short nights, haymaking and sundials are public folklore. **Every named character, place, creature and plot beat here is original to GerdQuest Calendar.** Nothing is borrowed from any game, book, film or brand. Modern rules. No page text names a weekday or a hero ("you"). Seasons flip south of the equator, so the story is about *the longest day* as a calendar event and never says it's hot.

## Premise and tone

Golden, drowsy and quietly urgent. **Brightmeadow** is a haymaking valley where the long June days are everything: hay must be cut and dried while the light lasts. This June, each day is a minute shorter than the one before, when it should be longer. Someone is **stealing daylight a minute at a time**. That someone is **Gloaming Pell**, a dusk-spirit who's tired of being chased off every evening by the endless summer light. She's been bottling the stolen minutes into fireflies and keeping them in a lantern-cage under **Owlstone Tor**.

You're Brightmeadow's **sundial-keeper**. Win the minutes back before midsummer goes dark, and decide what a fair share of the light looks like.

## Core mechanic: light and dark pages

Every page is set at a **time of day**: **dawn**, **noon**, **dusk** or **night**, shown in the page's art and its first line. The time changes what's easy:
- **Noon pages:** physical and travel checks are easier (tagged `physical`, `travel`), and stealth is harder.
- **Night pages:** stealth and perception get the bonus (`stealth`, `perception`), and fights are against the dark's creatures.
- **Dawn and dusk pages:** a choice of two paths, one for each.

No engine work is needed. The time is written into each page's options (check difficulty and tags), and the heroes' passives favour different times of day.

**Minutes won back:** each week has three **firefly jars** to free (flags `ld_jar_<n>`). They work like the March jars in pairs, plus one each week that's freed only if both of its pair are. The final fight and the epilogue read them.

## Heroes

The usual stat shape (13 or 11 max health, Attack 1–2, Defense 1–2, d8 weapon die).

1. **Wilmot Sheaf, Haymaker.** Passive: Make Hay (+2 physical, travel). Scythe Sweep (addDie d6 attack, 2 per rest). Haycock (addDie d6 defense, 2 per rest). Level 2: Cider Break (heal d6+3, 1 per rest). Level 3: Second Cut (reroll once per page).
2. **Philippa Vane, Sundial-Reader.** Passive: Shadow-Length (+2 lore, perception). Noon Glare (addDie d6 damage, 2 per rest). Gnomon (addDie d6 check, 2 per rest). Level 2: Shade (heal d6+2, 1 per rest). Level 3: True Hour (reroll once per page).
3. **Corwen Pratt, Night-Watchman.** Passive: Owl-Eyed (+2 stealth, perception). Lantern Swing (addDie d6 attack, 2 per rest). Shuttered (addDie d6 defense, 2 per rest). Level 2: Flask of Tea (heal d6+2, 1 per rest). Level 3: Last Round (addDie d10 check, 1 per rest).
4. **Bee Allard, Beekeeper.** Passive: Hum (+2 social, travel). Smoke Puff (addDie d6 check/defense, 2 per rest). Swarm (addDie d6 damage, 2 per rest). Level 2: Honeycomb (heal d8+1, 1 per rest). Level 3: Queen's Calm (reroll once per page).

## Page plan (30 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | The sundial is wrong: noon came a minute early. You are made keeper | |
| 2–5 | The hayfields at every hour; the first firefly jars | |
| 6 | The tithe barn | Rest, shop |
| 7 | The bee-garths at dusk | **The Gnat Cloud**, week 1 boss: a dusk-swarm that eats the last light |
| 8–12 | The mill-race, the night fair, the owl-wood | |
| 13 | The beekeeper's lodge | Rest, shop, level-up 2 |
| 14 | Owlstone Tor's foot | **The Long Shadow**, week 2 boss: a shadow that came loose from its owner at sunset |
| 15–19 | Up the tor by night; the hidden cage glimpsed | |
| 20 | The shepherd's hut at the top | Rest, shop, level-up 3 |
| 21 | The solstice | **The Midsummer Moth**, solstice boss: a moth the size of a haycart, drawn by the caged light |
| 22–25 | After the solstice, the days are meant to shorten: the light goes back slowly | |
| 26 | The tithe barn again | Rest, shop |
| 27–28 | Under Owlstone Tor: the firefly cage (a check, not a fight) | |
| 29 | The cage-hall | **Gloaming Pell** (final). Freed jars soften the fight. The ending is a bargain: dusk gets its own hour back |
| 30 | Brightmeadow | The haymaking supper: epilogue, no fight |

## Enemies and bosses

Ordinary foes are at January's range: **Dusk Midge**, **Hay Goblin**, **Will-o'-Wick**, **Night-Jar Hag**. The bosses use January's four stat lines on pages 7, 14, 21 and 29.

## Items and rewards

- **Shop:** Strawberry Tart (heal d6+3), Elderflower Fizz (+1 Attack page bonus), Lucky Button, Sun-Hat (head, +1 Defense, +1 con), Firefly Jar (slotDie d6 check), Hay Fork (slotDie d6 damage). End trinket: **Pell's Dusk-Stone** (+1 wis, +1 Defense).
- **Keepsakes** at 3 / 7 / 14 / 21 / 30 days: a dried cornflower, a gnat in amber, a shadow-thread, a moth-wing scale, a firefly in a glass bead.
- **Looks:** Golden-hour paper, Haystalk edge, Sundial dice. **Tokens:** Solstice rim, Firefly rim, Sundial emblem.
- **Achievements:** **All the light back** (finish); **Every page on its day**; **Every minute counted** (all jars freed; a plea on page 29 frees any left); **Back next June**.

## Decisions for the owner

1. **Times of day as written page settings**, with no engine change. Recommended: yes. The alternative is a real day/night engine state that changes all checks, which is more work.
2. **Pell is lonely, not wicked**, and the ending is a fair share of light. Recommended: yes.
3. **Solstice boss on page 21** and the final boss on 29. Recommended: yes.
