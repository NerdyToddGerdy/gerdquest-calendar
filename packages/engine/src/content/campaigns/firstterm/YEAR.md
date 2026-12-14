# First Term: the September campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet.

Campaign id `firstterm` (content ids use the prefix `ft_`). A **seasonal** campaign (#135): **30 pages** from September 1 to 30, open to start until October 7. Engine side: `season: { month: 9, label: 'September event' }`, and `pageCount: 30`.

A new school year, apprenticeships, and harvest-time and equinox festivals are public. **Every named character, place, creature and plot beat is original to GerdQuest Calendar.** It isn't a wizard school. The school teaches *odd trades*: knot-tying, bell-tuning, map-drawing, weather-reading, beekeeping and lock-mending. Nothing is borrowed from any game, book, film or brand. Modern rules. No page text names a weekday or a hero. Seasons flip south of the equator, so the story is about a new *term* and leans on the school year, not the leaves.

## Premise and tone

Warm, busy and funny, with a mystery underneath. **The Guildhouse School of Uncommon Trades** sits in a crooked old building on a hill above **Tallowmarket**. Every September it takes in a few apprentices for a trial term. You're one of them. Lessons go wrong in exactly the ways lessons do. But the building has a secret: it moves itself one room to the left every night, and the old **Founder's Bell** in its tower, silent for fifty years, has started ringing on its own.

## Core mechanic: lessons

- **Each week teaches a trade**, and you keep it for the rest of the month as an item (**a tool of the trade**) that gives a die or a bonus:

  | Week | Lesson | You keep |
  |---|---|---|
  | 1 | Knots and Ropes | **Apprentice's Cord**: slotDie d6 check |
  | 2 | Locks and Keys | **Pick Set**: trinket, +1 dex, +1 Defense |
  | 3 | Bells and Tuning | **Tuning Fork**: slotDie d6 damage |
  | 4 | Maps and Ways | **Folding Map**: slotDie d6 check/defense |

- **Each lesson page** has a practical (a check) and a mishap (a funny failure that costs nothing).
- **The exam:** the final boss is the term's practical exam, and each lesson's tool helps in it.

No engine work is needed: the tools are items. *Decision 1 asks whether you'd rather they were abilities.*

**The equinox page (22):** the **Lamplighting**, a school festival where every apprentice lights a lantern on the roof. It's a social page with no fight and a keepsake.

## Heroes (new apprentices)

The usual stat shape.

1. **Oona Bracken, Farm Girl.** Passive: Strong Back (+2 physical, travel). Pitchfork (addDie d6 attack, 2 per rest). Stubborn (addDie d6 defense, 2 per rest). Level 2: Mum's Fruitcake (heal d6+3, 1 per rest). Level 3: Try Again (reroll once per page).
2. **Lemuel Pask, Bookish.** Passive: Read Ahead (+2 lore, perception). Heavy Book (addDie d6 damage, 2 per rest). Footnote (addDie d6 check, 2 per rest). Level 2: Biscuit Ration (heal d6+2, 1 per rest). Level 3: Know the Answer (reroll once per page).
3. **Barty Merriweather, Class Clown.** Passive: Charm Offensive (+2 social, stealth). Whoopee (addDie d6 check, 2 per rest). Pratfall (addDie d6 defense, 2 per rest). Level 2: Tuck-Shop Bun (heal d6+2, 1 per rest). Level 3: Get Away With It (reroll once per page).
4. **Sunniva Lockwood, Scholarship Girl.** Passive: Prepared (+2 lore, tech). Slide Rule (addDie d6 attack, 2 per rest). Neat Notes (addDie d6 check, 2 per rest). Level 2: Thermos (heal d8+1, 1 per rest). Level 3: Top Marks (addDie d10 check, 1 per rest).

## Page plan (30 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | First day: the crooked building, the other apprentices, the room that moved | |
| 2–5 | Knots lesson; the dormitory; the bell rings once | |
| 6 | The common room | Rest, shop (the tuck shop) |
| 7 | The rope loft | **The Knotted Thing**, week 1 boss: a rope that tied itself into a beast |
| 8–12 | Locks lesson; a door that wasn't there yesterday | |
| 13 | The common room | Rest, shop, level-up 2 |
| 14 | The locked wing | **The Keyless Door**, week 2 boss: a door that fights to stay shut |
| 15–19 | Bells lesson; up the tower; the Founder's story | |
| 20 | The infirmary | Rest, shop, level-up 3 |
| 21 | The bell tower | **The Founder's Bell**, week 3 boss: the bell itself, ringing to be heard |
| 22 | The Lamplighting (the equinox) | Festival, no fight |
| 23–25 | Maps lesson; mapping the moving building | |
| 26 | The common room | Rest, shop |
| 27–28 | Exam revision; the night before (a check) | |
| 29 | The Great Hall | **The Practical Exam** (final): a construct of every trade at once. Each tool helps |
| 30 | The steps | End of the trial term: you're taken on. Epilogue |

## Enemies and bosses

Ordinary foes: **Ink Imp**, **Escaped Bee**, **Dust Bunny** (large), **Prefect's Hound**. The bosses use January's stat lines on pages 7, 14, 21 and 29.

## Items and rewards

- **Shop (the tuck shop):** Iced Bun (heal d6+3), Sherbet (+1 Attack page bonus), Lucky Button, School Scarf (head, +1 Defense, +1 con), Satchel (body, +3 max health), plus the four tools as prizes. End trinket: **Guild Badge** (+1 int, +1 Defense).
- **Keepsakes** at 3 / 7 / 14 / 21 / 30: a name tag, a reef knot, a small brass key, a bell-clapper charm, a lantern from the Lamplighting.
- **Looks:** Exercise-book paper, Ruled-margin edge, Ink-blot dice. **Tokens:** School-crest rim, Bell rim, Lantern emblem.
- **Achievements:** **Taken on** (finish); **Every page on its day**; **Top of the class** (pass every lesson's practical); **Back next September**.

## Decisions for the owner

1. **Tools as items or as abilities?** Recommended: items (no engine work). The issue says "each week teaches one ability you keep". Real abilities need a new effect, `{ type: 'ability', id }`, that adds an ability mid-run, which is small engine work any campaign could use. Say if you'd rather have that.
2. **Equinox festival on page 22**, with no fight. Recommended: yes.
3. **The school is for odd trades, not magic**, to keep well clear of any wizard-school story. Recommended: yes.
