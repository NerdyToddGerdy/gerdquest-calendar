# The Saltwind Regatta: the July campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet.

Campaign id `regatta` (content ids use the prefix `sr_`). A **seasonal** campaign (#133): **31 pages** from July 1 to 31, open to start until August 7. Engine side: `season: { month: 7, label: 'July event' }`, and `pageCount: 31`.

Sailing races, island-hopping, sea shanties, regattas and sea serpents in general are public folklore. **Every named character, boat, place, creature and plot beat is original to GerdQuest Calendar.** Nothing is borrowed from any game, book, film or brand. Modern rules. No page text names a weekday or a hero. The story is about a summer *holiday* race and never says it's hot, because seasons flip south of the equator.

## Premise and tone

Light, sunny and competitive. Every summer the **Saltwind Regatta** sails once round the **Ring**, seven islands in a warm, bright sea, and the winner holds the **Brass Albatross** for a year. You crew the **Tidy Margaret**, the smallest boat in the race. This year there's a sea serpent, **Old Coilwhistle**, who wants the trophy, because it looks exactly like the albatross that kept him company a hundred years ago. And there's a rival crew, the **Quorley sisters** on the **Gallant**, who cheat a bit and might become friends.

## Core mechanic: the race

- **The board:** the race standings are shown on each page as a short line, "You're 3rd of 6", kept with flags. There's no new engine state: there are **four position flags** (`sr_pos_1` to `sr_pos_4`, where 4 means 4th or worse), and each leg's result sets the new one.
- **The legs:** each week is one leg between islands. You **pick a route**:
  - **The Inside Passage:** short, with a hard check (rocks).
  - **Open Water:** long, with an easier check but a weather roll.
  - **The Serpent's Wake:** fast, but it's a fight.

  The leg's last page reads the route's result and moves you up or down.
- **The rivals:** the Quorleys, the **Harbourmaster's Pride**, the **Lugger Bess**, the **Pennant** and the **Sea-Pie**. They're described, not simulated: each leg's text says who passed whom.
- **The ending** depends on your final place and whether you befriended the Quorleys (`sr_friends`): first, top three, last but happy, or sharing the win.

## Heroes

The usual stat shape.

1. **Clementine Haul, Skipper.** Passive: Read the Water (+2 travel, perception). Boom Swing (addDie d6 attack, 2 per rest). Heave To (addDie d6 defense, 2 per rest). Level 2: Ginger Beer (heal d6+2, 1 per rest). Level 3: Fair Wind (reroll once per page).
2. **Rufus Tarrant, Deckhand.** Passive: Hand over Hand (+2 physical, travel). Belaying Pin (addDie d6 damage, 2 per rest). Splice (addDie d6 check, 2 per rest). Level 2: Ship's Cocoa (heal d6+3, 1 per rest). Level 3: All Hands (addDie d10 attack, 1 per rest).
3. **Dory Peel, Navigator.** Passive: Dead Reckoning (+2 lore, travel). Sextant Sight (addDie d6 check, 2 per rest). Chart Roll (addDie d6 defense, 2 per rest). Level 2: Shore Leave (heal d6+2, 1 per rest). Level 3: Star Fix (reroll once per page).
4. **Captain Ebb, the Ship's Cat.** A cat, and a full crew member. Passive: Nine Lives (+2 stealth, perception). Claws (addDie d6 attack, 2 per rest). Land on Your Feet (addDie d6 defense, 2 per rest). Level 2: Nap in the Sun (heal d6+2, 1 per rest). Level 3: Lucky Paw (reroll once per page).

## Page plan (31 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | Start day at Port Lanyard: the boats, the rivals, the trophy | |
| 2–5 | Leg 1 to Gull Isle; a serpent sighting | |
| 6 | Gull Isle harbour | Rest, shop |
| 7 | Gull Isle reef | **The Reef Crab King**, week 1 boss |
| 8–12 | Leg 2 to the Smoke Isles; the Quorleys cheat (a check to catch them) | |
| 13 | The Smoke Isles fish-market | Rest, shop, level-up 2 |
| 14 | A squall at sea | **The Squall-Wraith**, week 2 boss |
| 15–19 | Leg 3 to Lantern Key; the Quorleys are wrecked: rescue them or race on | |
| 20 | Lantern Key lighthouse | Rest, shop, level-up 3 |
| 21 | Lantern Key | **The Pirate Gull Flock**, week 3 boss (gulls after the trophy) |
| 22–26 | Leg 4, the last, home round the Ring; Coilwhistle's story | |
| 27 | Anchorage at Pebble Cay | Rest, shop |
| 28–29 | The final run in, through the Serpent's Gate (a check) | |
| 30 | The Serpent's Gate | **Old Coilwhistle** (final). Your place and friends change the fight. The ending: he gets a brass albatross of his own |
| 31 | Port Lanyard | The prize-giving: epilogue in four versions, by place |

## Enemies and bosses

Ordinary foes: **Snapping Gull**, **Barnacle Imp**, **Jelly Drift**, **Cutpurse Crab**. The bosses use January's stat lines on pages 7, 14, 21 and 30.

## Items and rewards

- **Shop:** Fish Supper (heal d6+3), Ship's Biscuit (+1 Attack page bonus), Lucky Button, Oilskins (body, +3 max health), Spyglass (slotDie d6 check), Sea Boots (feet, +1 dex, +1 Defense). End trinket: **A Brass Albatross Feather** (+1 cha, +1 Defense).
- **Keepsakes** at 3 / 7 / 14 / 21 / 31: a race pennant, a crab-king's claw, a squall-bottle, a lighthouse lens chip, a serpent scale.
- **Looks:** Sailcloth paper, Rope edge, Signal-flag dice. **Tokens:** Ship's-wheel rim, Pennant rim, Albatross emblem.
- **Achievements:** **Round the Ring** (finish); **Every page on its day**; **First home** (finish 1st); **No sailor left behind** (rescue the Quorleys); **Back next July**.

## Decisions for the owner

1. **Race positions as four flags**, with no engine work. Recommended: yes. The alternative is a numeric race-position stat, which needs a small engine change and would allow exact places.
2. **A cat as a hero.** Recommended: yes. It's a first for the series, and it's fun.
3. **Four endings by finishing place.** Recommended: yes.
