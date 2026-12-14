# The Long Table: the November campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet.

Campaign id `longtable` (content ids use the prefix `tb_`, because `lt_` is February's). A **seasonal** campaign (#137): **30 pages** from November 1 to 30, open to start until December 7. Its grace window overlaps Saving Santa's first week, so both can be on the desk at once. Engine side: `season: { month: 11, label: 'November event' }`, and `pageCount: 30`.

Harvest suppers, shared feasts, gratitude and the coming of winter fog are public and belong to many cultures. **Every named character, place, creature and plot beat is original to GerdQuest Calendar.** It isn't tied to any one country's holiday: no pilgrims, no turkeys named for a date, no national days. Modern rules. No page text names a weekday or a hero. Seasons flip south of the equator, so the fog comes from the **Fogwold** (a place), not the weather.

## Premise and tone

Warm, grateful and bustling, with a creeping chill. Every hundred years, before the **Fogwold** rolls down from the hills, every household of the valley of **Ashenhallow** must sit at one great table, the **Long Table**, a mile long and set in the open. The shared meal renews an old pact with the fog, which then stays on its hills. This is the hundredth year. The guests are scattered, half the valley has forgotten the pact, and someone is **cancelling the invitations**: letters keep arriving that say "The feast is off". That someone is **Mister Osric Thring**, the valley's notary, who thinks the pact is nonsense and the feast a waste of money.

You're the **Table-Warden**. Gather the guests, gather the dishes, and get everyone to the Long Table by the last night of November.

## Core mechanic: guests and dishes

- **Guests:** sixteen households, four a week. Each is a short visit: persuade them (social), help them (a check), or let them be. Each one that comes sets `tb_guest_<name>`.
- **Dishes:** each guest who comes **brings a dish**, an item kept for the finale. Plum Pudding is a heal, Spiced Cider a page bonus, Bread a ration, and so on. So who comes changes your kit for the last fight.
- **The finale reads the guests in four weekly groups** (March's pair pattern, scaled up): each full week of guests adds a line to the epilogue and softens the fog.
- **Thring's cancellations:** one a week. Catching it (a perception check) saves the next week's guests a page of persuading.

No engine work is needed.

## Heroes

The usual stat shape.

1. **Hepzibah Doyle, Cook.** Passive: Taste and See (+2 social, lore). Ladle (addDie d6 attack, 2 per rest). Oven Mitts (addDie d6 defense, 2 per rest). Level 2: Second Helping (heal d6+3, 1 per rest). Level 3: Family Recipe (reroll once per page).
2. **Absalom Reed, Carter.** Passive: Knows the Roads (+2 travel, physical). Whip-Crack (addDie d6 damage, 2 per rest). Cart-Shield (addDie d6 defense, 2 per rest). Level 2: Thermos of Broth (heal d6+2, 1 per rest). Level 3: Short Cut (reroll once per page).
3. **Merrin Coldharbour, Fog-Herd.** One of the few who still walks the Fogwold. Passive: Fog-Wise (+2 perception, stealth). Crook (addDie d6 attack, 2 per rest). Lantern (addDie d6 check, 2 per rest). Level 2: Warm Stone (heal d6+2, 1 per rest). Level 3: Find the Path (addDie d10 check, 1 per rest).
4. **Grandfather Abernethy, Last Guest of the Old Feast.** Was a boy at the last Long Table. Passive: Remember When (+2 lore, social). Walking Stick (addDie d6 attack, 2 per rest). Old Bones (addDie d6 defense, 2 per rest). Level 2: Nap (heal d8+1, 1 per rest). Level 3: Tall Tale (reroll once per page).

## Page plan (30 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | The first cancellation arrives; you're made Table-Warden | |
| 2–5 | Week 1's households (the mill, the forge, the dairy, the orchard) | |
| 6 | Hepzibah's kitchen | Rest, shop |
| 7 | The Fog's edge | **The Fog-Hound**, week 1 boss |
| 8–12 | Week 2's households (the far farms) | |
| 13 | The Carter's barn | Rest, shop, level-up 2 |
| 14 | The old bridge | **The Toll-Troll** (a troll who only wants an invitation), week 2 boss |
| 15–19 | Week 3's households (the hill folk); Thring's office | |
| 20 | The inn | Rest, shop, level-up 3 |
| 21 | The Fogwold path | **The Grey Shepherd**, week 3 boss: the fog's own herdsman |
| 22–25 | Week 4's households (the ones nobody visits); Thring's change of heart, if you let him | |
| 26 | The Long Table, being laid | Rest, shop |
| 27–28 | Laying the mile of table; the fog coming down (a check) | |
| 29 | The Long Table | **The Fogwold** (final): the fog itself, rolling down the table. Guests and dishes help. The ending: the pact is renewed |
| 30 | The feast | Epilogue: everyone who came, at one table. Thring brings a pie |

## Enemies and bosses

Ordinary foes: **Fog Wisp**, **Pantry Rat** (large), **Crow Thief**, **Mist Moth**. The bosses use January's stat lines on pages 7, 14, 21 and 29.

## Items and rewards

- **Dishes** (from guests): Plum Pudding (heal d6+3), Spiced Cider (+1 Attack page bonus), Harvest Loaf (ration), Pickled Walnuts (cure), Honey Cake (heal d4+2).
- **Shop:** Lucky Button, Knitted Shawl (body, +3 max health), Lantern (slotDie d6 check), Carving Knife (slotDie d6 damage). End trinket: **The Warden's Napkin Ring** (+1 cha, +1 Defense).
- **Keepsakes** at 3 / 7 / 14 / 21 / 30: an invitation card, a fog-hound's collar, a troll's toll-coin, a grey shepherd's bell, a place-card with your name.
- **Looks:** Tablecloth paper, Lace edge, Pewter dice. **Tokens:** Harvest-wreath rim, Long-table rim, Candle emblem.
- **Achievements:** **The pact renewed** (finish); **Every page on its day**; **Everyone came** (all sixteen households); **Thring's pie** (he changes his mind); **Back next November**.

## Decisions for the owner

1. **Sixteen guests in four weekly groups, each bringing a dish.** Recommended: yes.
2. **Not tied to any one country's holiday.** Recommended: yes, as the issue asks.
3. **Thring can change his mind** (an achievement), not just be beaten. Recommended: yes.
