# The Heat-Haze Fair: the August campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet.

Campaign id `heathaze` (content ids use the prefix `hh_`). A **seasonal** campaign (#134): **31 pages** from August 1 to 31, open to start until September 7. Engine side: `season: { month: 8, label: 'August event' }`, and `pageCount: 31`.

Travelling fairs, fairground games, fortune-tellers and the August shooting stars are public folklore. **Every named character, place, creature and plot beat is original to GerdQuest Calendar.** Nothing is borrowed from any game, book, film or brand. The fair isn't any real or fictional carnival. The shooting-star night is a fair night of wishes, and has nothing to do with Starwake's space story. Modern rules. No page text names a weekday or a hero.

## Premise and tone

Bright, noisy and a bit uncanny. **Pellingham's Travelling Fair** comes to the downs every August and stays a month. Its games are a little too real: the coconut shy's coconuts throw back, the hall of mirrors keeps a reflection, and the high striker's bell rings somewhere far away. The fair's owner, **Mister Ozias Pellingham**, won the fair itself thirty years ago on a single turn of **the Wheel**, from someone who should never have bet it. The Wheel wants to be won back.

You're a fair-hand, hired for the month. Play the games, win the prizes, and find out who the Wheel really belongs to.

## Core mechanic: fair games

Each week has **three fair games**, small dice minigames written as page options, with no engine work:

| Game | How it plays | Prize |
|---|---|---|
| Ring Toss | Three dex checks in a row; one prize per hit | Small items |
| High Striker | One strength check; the higher the total, the better (bands) | A keepsake at 20+ |
| The Wheel | A pure luck roll (a d20 band table); some bands cost coin | Coin, or trouble |
| Coconut Shy | A dex check that turns into a short fight if you miss | Coin |
| Fortune Booth | A wis check: a true fortune shows a later page's secret | A flag |
| Hall of Mirrors | Perception; fail it and your reflection fights you (week 2 boss) | |

Prizes are **tickets** (flags `hh_ticket_<n>`). The more tickets you have, the more help you get in the finale.

**Page 12, the night of shooting stars:** a page set at night on the 12th, when the year's shooting stars peak. It has no fight. A wish picks one of three boons for the rest of the month (a page bonus, a heal, or a ticket).

## Heroes

The usual stat shape.

1. **Nettie Wrenshaw, Ring-Toss Ace.** Passive: Good Eye (+2 perception, physical). Flick (addDie d6 attack, 2 per rest). Duck and Weave (addDie d6 defense, 2 per rest). Level 2: Toffee Apple (heal d6+2, 1 per rest). Level 3: One More Go (reroll once per page).
2. **Big Arlo Brandle, Strongman.** Passive: Hammer Arm (+2 physical, social). Mallet (addDie d8 damage, 1 per rest). Brace (addDie d6 defense, 2 per rest). Level 2: Raw Egg (heal d6+3, 1 per rest). Level 3: Ring the Bell (addDie d10 attack, 1 per rest).
3. **Madame Seraphine Hartle, Fortune-Teller.** Passive: Crossed Palm (+2 lore, social). Tarot Flick (addDie d6 check, 2 per rest). Crystal Glint (addDie d6 damage, 2 per rest). Level 2: Peppermint Tea (heal d6+2, 1 per rest). Level 3: Foreseen (reroll once per page).
4. **Scrap Callow, Runaway.** Joined the fair last week. Passive: Under the Canvas (+2 stealth, travel). Catapult (addDie d6 attack, 2 per rest). Quick Feet (addDie d6 defense, 2 per rest). Level 2: Candyfloss (heal d6+2, 1 per rest). Level 3: Not Me (reroll once per page).

## Page plan (31 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | The fair arrives overnight; you're hired | |
| 2–5 | The first games; the coconuts throw back | |
| 6 | The fair-hands' wagon | Rest, shop |
| 7 | The Coconut Shy | **The Coconut King**, week 1 boss |
| 8–11 | The hall of mirrors; the fortune booth's warning | |
| 12 | The night of shooting stars | A wish, no fight |
| 13 | The cook-tent | Rest, shop, level-up 2 |
| 14 | The Hall of Mirrors | **Your Reflection**, week 2 boss (it has your stats, scaled down) |
| 15–19 | The ghost train; the helter-skelter; who used to own the fair | |
| 20 | The cook-tent | Rest, shop, level-up 3 |
| 21 | The Big Top | **The Clockwork Ringmaster**, week 3 boss |
| 22–26 | The Wheel's story; finding its true owner (an old woman in the village) | |
| 27 | The village pub | Rest, shop |
| 28–29 | The fair's last night; packing up begins (a check) | |
| 30 | The Wheel | **The Wheel of Pellingham** (final): it spins itself into a whirling foe. Tickets soften the fight. The ending: the Wheel goes back to its owner, and Pellingham is free |
| 31 | The empty field | The fair leaves at dawn: epilogue |

## Enemies and bosses

Ordinary foes: **Throwing Coconut**, **Hook-a-Duck**, **Ghost-Train Ghoul** (a person in a sheet, actually), **Candyfloss Golem**. The bosses use January's stat lines on pages 7, 14, 21 and 30.

## Items and rewards

- **Shop:** Toffee Apple (heal d6+3), Fizzy Pop (+1 Attack page bonus), Lucky Button, Straw Boater (head, +1 cha, +1 Defense), Prize Goldfish (trinket, +1 wis), Pea-Shooter (slotDie d6 damage). End trinket: **The Last Ticket** (+1 dex, +1 Defense).
- **Keepsakes** at 3 / 7 / 14 / 21 / 31: a fair ticket stub, a coconut-shy ball, a mirror shard, a ringmaster's top-hat pin, a wheel peg.
- **Looks:** Striped-tent paper, Bunting edge (a variant), Fairground-lights dice. **Tokens:** Big-wheel rim, Ticket rim, Goldfish emblem.
- **Achievements:** **The fair moves on** (finish); **Every page on its day**; **Ring the bell** (high striker 20+); **Ten tickets**; **Back next August**.

## Decisions for the owner

1. **Fair games as written options** (checks and bands), with no engine minigames. Recommended: yes. The alternative is real minigame UI, which is a bigger engine and UI project.
2. **Page 12 as the shooting-star wish night**, with no fight. Recommended: yes.
3. **The "Your Reflection" boss** uses fixed stats close to an average hero. Recommended: yes. Copying the player's real stats would need engine work.
