# The Hollow Lantern: the October campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet.

Campaign id `hollowlantern` (content ids use the prefix `hl_`). A **seasonal** campaign (#136): **31 pages** from October 1 to 31, ending on Halloween, and open to start until November 7. Engine side: `season: { month: 10, label: 'October event' }`, and `pageCount: 31`.

Halloween, carved lanterns, masks, harvest fairs, ghost stories and the old idea that the veil between worlds thins at the end of October are public folklore. **Every named character, place, creature and plot beat is original to GerdQuest Calendar.** Nothing is borrowed from any game, book, film or brand. It's spooky but never gruesome: no gore and no real harm to anyone who isn't a monster. Modern rules. No page text names a weekday or a hero.

## Premise and tone

Cosy-spooky, with candle-light and a shiver. Every October a lantern-lit fair appears overnight in **Hallowbrook** water-meadow: **the Lantern Market**, stalls of carved lanterns, masks and strange sweets, run by people nobody recognises. This year the visitors who go in don't come back out. Their lanterns are still glowing on the stalls, with their faces in them. The market's keeper, **the Hollow Lantern**, a tall figure with a carved lantern for a head, is collecting them for a reason. You go in on the 1st with a borrowed mask and a list of the missing.

## Core mechanic: masks

You **wear one mask at a time**. Masks are head-slot gear with different bonuses, so swapping masks changes what you're good at, with no engine work:

| Mask | Bonus | Found on page |
|---|---|---|
| The Fox | +1 dex, +1 cha | Start |
| The Owl | +1 wis, +1 Defense | 5 |
| The Hare | +1 dex, +1 Attack | 10 |
| The Badger | +1 con, +3 max health | 16 |
| The Crow | +1 int, +1 wis | 23 |

Some options need a mask: "Only with the Owl mask" uses `requires` on a flag that wearing it sets. *Decision 1 asks whether a mask should give an ability instead.*

**The missing:** there are twelve lanterns with faces, three a week (`hl_freed_<name>`), in pairs like the March jars. Each one you free tells you something about the Hollow Lantern.

## Heroes

The usual stat shape. One hero is a friendly ghost, as the issue suggests.

1. **Agnes Pumphrey, Lantern-Carver.** Passive: Steady Knife (+2 physical, perception). Carving Knife (addDie d6 attack, 2 per rest). Candle-Shield (addDie d6 defense, 2 per rest). Level 2: Pumpkin Soup (heal d6+3, 1 per rest). Level 3: Re-Light (reroll once per page).
2. **Elias Grimsby, Gravedigger.** Gentle and unbothered. Passive: Seen Worse (+2 lore, physical). Spade (addDie d6 damage, 2 per rest). Dig In (addDie d6 defense, 2 per rest). Level 2: Flask (heal d6+2, 1 per rest). Level 3: Six Feet (addDie d10 attack, 1 per rest).
3. **Miss Wisteria Cobb, Ghost.** Died in 1890 and is very cross about it. Passive: Pass Through (+2 stealth, perception). Chill Touch (addDie d6 damage, 2 per rest). Fade (addDie d6 defense, 2 per rest). Level 2: Remember Being Warm (heal d6+2, 1 per rest). Level 3: Haunt (reroll once per page).
4. **Ferris Quaile, Mask-Maker's Apprentice.** Passive: Many Faces (+2 social, stealth). Paper Cut (addDie d6 attack, 2 per rest). Glue Pot (addDie d6 check, 2 per rest). Level 2: Toffee (heal d6+2, 1 per rest). Level 3: Quick Change (reroll once per page).

## Page plan (31 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | The market appears; the first missing face; you take the Fox mask | |
| 2–5 | The sweet-stalls, the mask-stalls; the Owl mask | |
| 6 | Hallowbrook inn | Rest, shop |
| 7 | The Scarecrow Walk | **The Straw Warden**, week 1 boss |
| 8–12 | The ghost-lights over the river; the Hare mask | |
| 13 | The church porch | Rest, shop, level-up 2 |
| 14 | The river | **The Drowned Choir**, week 2 boss (singers, not scary-looking, but sad) |
| 15–19 | The Bone Orchard (apple trees, white bark); the Badger mask | |
| 20 | Grimsby's lodge | Rest, shop, level-up 3 |
| 21 | The orchard | **The Hungry Hedge**, week 3 boss |
| 22–26 | The keeper's tent; the Crow mask; the Hollow Lantern's story (lost his own face long ago) | |
| 27 | Hallowbrook inn | Rest, shop |
| 28–29 | All Hallows' Eve preparations; the last lanterns (a check) | |
| 30 | The Lantern Market's heart | **The Hollow Lantern** (final). Freed faces fight beside you. The ending: he finds his own face among the lanterns |
| 31 | Halloween night | The village's own Halloween: epilogue, with every freed face at the bonfire |

## Enemies and bosses

Ordinary foes: **Jack-Lantern Imp**, **Bat Cloud**, **Rag Ghost**, **Mask-Thief Fox**. The bosses use January's stat lines on pages 7, 14, 21 and 30.

## Items and rewards

This is likely the most popular month, so it gets **extra keepsakes** and **two looks**.
- **Shop:** Toffee Apple (heal d6+3), Soul Cake (+1 Attack page bonus), Lucky Button, Black Cloak (body, +3 max health), Candle Stub (slotDie d6 check), Rowan Twig (slotDie d6 damage). End trinket: **The Keeper's Candle** (+1 wis, +1 Defense).
- **Keepsakes** at 3 / 7 / 10 / 14 / 21 / 25 / 31: a sugar skull sweet, a straw doll, a fox-mask ribbon, a choir-boy's hymn sheet, an apple of white bark, a crow feather, a lantern with your own face (smiling).
- **Looks:** Candle-lit paper, Cobweb edge, Bone dice, and a full **Hallowbrook desk** look (night-sky table).
- **Tokens:** Pumpkin rim, Mask rim, Lantern emblem.
- **Achievements:** **All faces home** (free all twelve); **Every page on its day**; **Every mask** (find all five); **Trick and treat** (finish); **Back next October**.

## Decisions for the owner

1. **Masks as head-slot gear** (one worn at a time; gear gives stat bonuses only, so a mask can't add a tag bonus like +1 to stealth), with no engine work. Recommended: yes. The alternative is masks that swap abilities, which needs an engine change.
2. **A ghost hero** (Miss Cobb). Recommended: yes.
3. **Extra rewards** (seven keepsakes and a full desk look), because it's likely the most popular month. Recommended: yes.
4. **Spooky, never gruesome.** Recommended: yes.
