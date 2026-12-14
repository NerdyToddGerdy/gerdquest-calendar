# The Ribbon Court: the May campaign

STATUS: **outline for the owner's approval** (drafted 2026-12-14). No pages are written yet. Once it's approved, the pages go in `days/index.ts`, openings in `days/openings.ts`, heroes, enemies and items in `content.ts`, the catalog entry in `meta.ts`, and scene art in `src/ui/scenes/ribboncourt.tsx`, as in March.

Campaign id `ribboncourt` (content ids use the prefix `rc_`). A **seasonal** campaign (#131): **31 pages** from May 1 to 31. It can be started from May 1 until June 7 (7 days after the last page, `SEASON_GRACE_DAYS`). Every run begins on May 1, and it comes back every year; earlier runs stay on the desk. Engine side: `season: { month: 5, label: 'May event' }` on the catalog entry, and `pageCount: 31`.

Maypoles and ribbon dances, May Day garlands, washing your face in May-morning dew, hawthorn ("may") blossom, and May Eve bonfires are public folklore, and so is the old idea of a fair folk who keep their own court. **Every named character, place, creature and plot beat here is original to GerdQuest Calendar.** The court is our own. There's no Titania, Oberon, Mab, Seelie or Unseelie, and nothing else borrowed from any game, book, film or brand. Modern rules. No page text names a weekday or a hero ("you").

## Premise and tone

Bright, mischievous and a little dangerous, the way old stories about the fair folk are. It's choice-driven: the month is a contest, and the player decides who wins it. The issue asks for "favour with three courts" and different endings, so it's built around **branching endings**.

**Whitlow Green** is a village with the tallest maypole in the county, and a gap in the hawthorn hedge that, in May, opens onto somewhere else. Every seven years the fair court on the far side, the **Ribbon Court**, crowns a new head for the summer. It's done with a crown woven from the village's maypole ribbons, and by old bargain, a mortal ties its last knot. This is a seventh year. Three rivals want the crown, and every one of them is cheating:

- **Lady Hawsley of the Thorn**, who rules the hawthorn. Proud and correct. She's stealing the other courts' ribbons so that only her colours can be woven.
- **Lord Glistern of the Dew**, who rules May-morning. Charming and vain. He's washing the voters' faces in enchanted dew so they'll adore him.
- **The Ashling Marchant of the Embers**, who rules the May Eve fires. Restless and generous. They're burning the dance-music, so no one else's dance can be finished.

You're the mortal who ties the knot, chosen because you walked through the hedge-gap on May morning without being asked. You have until the last bonfire burns out on the last night of May. Over the month you'll be wooed, tested and tricked by all three. Each week you side with one court, or expose its cheating. On the last night you tie the knot for whoever has earned it, or for the fourth candidate nobody noticed: **Nib Thistlewaite**, a hedge-sprite who sweeps the dancing ground and hasn't cheated at all.

## Setting and places (all original)

- **Whitlow Green**, the village, with **the Pole** (the maypole), **the Garland House** where the ribbons are kept, and **the Stile**, the hedge-gap.
- Beyond the hedge: **the Hollow Hill**, where the court sits; **Thornhall** (Hawsley's court, a palace grown from living hedge); **Dewmere** (Glistern's, a lake that is only there at dawn); **the Kindling** (the Marchant's, a ring of never-quite-lit bonfires); **the Dancing Ground**, swept every night by Nib.

## Recurring characters

- **Granny Tolley**, who tied the knot fifty years ago and won't say who she chose.
- **The three rivals**, as above. Each one is likeable in their own way, and each one is cheating.
- **Nib Thistlewaite**, the hedge-sprite: tiny, honest, and too shy to say they'd like the crown.

## Heroes (chosen at the start, modern rules)

Same stat shape as January to April: 13 or 11 max health, Attack 1–2, Defense 1–2, a d8 weapon die. Roughly one passive, two or three dice, and one heal or reroll each.

1. **Maudie Fairweather, Maypole Dancer.** Has never missed a step, and the fair folk notice. Passive: Ribbon Step (+2 physical, social). Twirl (addDie d6 defense, 2 per rest). Garland Lash (addDie d6 attack, 2 per rest). Level 2: Second Wind (heal d6+2, 1 per rest). Level 3: Lead the Dance (reroll once per page).
2. **Tobias Hayward, Hedge-Layer.** Knows every hedge in the parish, including the one that isn't always there. Passive: Hedgecraft (+2 travel, lore). Billhook (addDie d6 damage, 2 per rest). Laid Stems (addDie d6 defense/check, 2 per rest). Level 2: Elderflower Cordial (heal d6+3, 1 per rest). Level 3: Old Ways (reroll once per page).
3. **Clemency Ash, Bonfire-Keeper.** Has kept the May Eve fire since she was nine. Passive: Ember-Eye (+2 perception, lore). Spark (addDie d6 damage, 2 per rest). Smoke Screen (addDie d6 defense, 2 per rest). Level 2: Warm Hands (heal d6+2, 1 per rest). Level 3: Fire-Walk (addDie d10 check, 1 per rest).
4. **Juno Petch, Ribbon Pedlar.** Sells ribbons, buttons and gossip, and the court owes her money. Passive: Patter (+2 social, perception). Yard of Silk (addDie d6 check, 2 per rest). Pedlar's Pack (addDie d6 attack, 2 per rest). Level 2: Good Bargain (reroll once per page). Level 3: Honey Cake (heal d8+1, 1 per rest).

Each also gets a concept blurb in the January to April voice. Names, traits and blurbs are final-draft items for the content phase.

## Core mechanic: favour and the four endings

Each of the first four weeks has a **court week**: a few pages where one rival asks a favour or offers a bargain. You choose:
- **Side with them:** an easy option. It sets `rc_favour_<court>_<week>`, and that court helps you later (a shop discount, an ally in a fight).
- **Expose their cheat:** a hard check. It sets `rc_exposed_<court>`, and that court can no longer win the crown.
- **Stay out of it:** no check, no flag, and the story goes on.

Favour is counted the March way, with flags and no new engine work. The second favour to a court comes in two versions (`requires` on the first, `hideLocked`), so `rc_favoured_<court>` is set when you've sided with a court twice. On page 30, the knot can be tied for:

| Ending | Needs | What summer is like |
|---|---|---|
| **The Thorn Crown** | `rc_favoured_thorn`, not exposed | A tidy, proper summer: hedges trimmed, rules kept, no surprises |
| **The Dew Crown** | `rc_favoured_dew`, not exposed | A beautiful, flattering summer: everyone is in love, nothing gets done |
| **The Ember Crown** | `rc_favoured_embers`, not exposed | A wild, warm summer: dancing every night, and something always catches fire |
| **The Honest Crown** | all three rivals exposed | Nib is crowned. A quiet, kind summer, and the court sweeps its own floor |

A run always has at least one ending open. If nobody qualifies, Granny Tolley's knot (no favour, no exposure) gives the Honest Crown by default, "the way I did it". Each ending is its own epilogue page (page 31 in four versions, `requires` and `hideLocked`), and each sets a flag for the achievements.

## Page plan (31 pages)

| Pages | Beat | Boss / rest |
|---|---|---|
| 1 | May morning: dew, garlands, the Pole goes up; you step through the Stile | |
| 2–5 | The Hollow Hill and the contest's rules; **the Thorn's week**: Hawsley's favour (3), her stolen ribbons (5) | |
| 6 | The Garland House | Rest, shop |
| 7 | Thornhall | **The Briar Knight**, week 1 boss: Hawsley's champion, a knight of woven hawthorn, sent to "test" you |
| 8–12 | **The Dew's week**: Dewmere at dawn, Glistern's favour (9), the enchanted voters (11), a dew-drunk village (12) | |
| 13 | Granny Tolley's cottage | Rest, shop, level-up 2 |
| 14 | Dewmere | **The Mere-Drake**, week 2 boss: a dragon of mist that only exists while the dew lasts |
| 15–19 | **The Embers' week**: the Kindling, the Marchant's favour (16), the burnt music (18), a dance that won't stop (19) | |
| 20 | The bonfire-keepers' bothy | Rest, shop, level-up 3 |
| 21 | The Kindling | **The Cinder Stag**, week 3 boss: a stag of live coals, loosed when the music burned |
| 22–26 | **All three at once**: the rivals bid against each other; your last favours and exposures; Nib's secret (25) | |
| 27 | The Dancing Ground, swept | Rest, shop |
| 28–29 | The last bonfires lit, one by one; the ribbons gathered (a check, not a fight) | |
| 30 | The Hollow Hill | **The Knotted Crown** (final): the three cheats have tangled the ribbons into a living whirl of colour that won't be tied. Each court you favoured sends an ally (a heal or +1 to a roll), and each cheat you exposed weakens the knot. Never skipped. After the fight, you choose whom to tie it for, from the endings open to you |
| 31 | Whitlow Green | The crowning: one of four epilogues. Summer begins |

Rest pages fall the day before each of the first three bosses (6, 13, 20). The last rest is on 27, with two quiet pages before the final boss on 30, which is January's and March's shape. Level-ups come on 13 and 20 (level 3 cap).

## Enemies and bosses (relative to January)

Ordinary foes sit at January's range (ac 10–12, toughness 3–5, hits 10–11, dmg 1–2), two at a time: **Thorn Sprite** (page 4), **Will-o'-Dew** (10), **Ember Moth** (17), **Ribbon Snake** (23, a loose maypole ribbon). The bosses match January's stats:

| Boss | Page | Stats (ac / toughness / hits / dmg) | January equivalent |
|---|---|---|---|
| The Briar Knight | 7 | 12 / 6 / 12 / 3 | The Unwound Watchman |
| The Mere-Drake | 14 | 13 / 7 / 14 / 4 | The Wolf Moon |
| The Cinder Stag | 21 | 14 / 8 / 17 / 6 | The Doorwarden |
| The Knotted Crown | 30 | 15 / 10 / 19 / 8 | The Last Stroke of the Old Year |

## Items

- **Start items:** ration ×2, a Lucky Button (the shared reroll token), and a sprig of may blossom (slotDie d4 check).
- **Shop items** (`rc_` prefix):
  - **Honey Cake:** heal d6+3.
  - **May-Dew Tonic:** +1 to every roll, page bonus.
  - **Lucky Button:** the shared reroll token.
  - **Ribbon Reel:** slotDie d6 check/defense.
  - **Bonfire Ember (in a tin):** slotDie d6 damage.
  - **Green Kirtle:** body, +3 max health.
  - **Dancing Slippers:** feet, +1 dex, +1 Defense.
  - **Hawthorn Crown (a small one):** head, +1 cha, +1 Defense.
- **Trinket** won at the end: the **Last Knot**, which differs by ending: Thorn +1 Defense, Dew +1 cha, Ember +1 Attack, Honest +1 wis. Each is magical.

## Rewards (earned by play only)

- **Keepsakes** at 3 / 7 / 14 / 21 / 31 days:
  - A May-morning garland.
  - A hawthorn thorn.
  - A drop of dew in glass.
  - A cooled ember.
  - A length of crown ribbon.
- **Looks:** **Maypole stripe** (paper), **Garland edge** (edge), **Ribbon-wound dice** (dice).
- **Tokens:** **Hawthorn rim**, **Dewdrop rim**, **Bonfire emblem**.
- **Achievements:**
  - **The knot is tied** (finish).
  - **Every page on its day** (all of May 1–31, each on its date at the desk).
  - **The honest crown** (crown Nib).
  - **Kingmaker** (one achievement each for crowning the Thorn, the Dew and the Embers, so the other endings are worth a second May).
  - **Back next May** (runs in two different Mays).

All of these come round every year, so none is missable.

## Balance

Same targets as January to April: the finale kills about 10% of runs at `enemyHealth` 1.0. Allies from favoured courts and weakening from exposed cheats roughly balance, so every ending path should land within a couple of points of that. The sim runs with random choices, which covers all four paths.

## Decisions for the owner

1. **Four endings**: one per court plus the Honest Crown, chosen by the player from those open after the final fight. Recommended: yes. The alternative is one ending fixed by the most favour, which is simpler but takes the choice away.
2. **Favour counted with flags** (sided twice means favoured) and **exposure locks a court out**. No engine work. Recommended: yes.
3. **Nib as the hidden fourth candidate**, open only by exposing all three, or by default if nobody qualifies. Recommended: yes.
4. **Bosses on 7, 14, 21 and 30, with page 31 as the crowning epilogue.** Recommended: yes.
5. **The rivals are likeable cheats, not villains**, and every ending is a good summer in its own way. Recommended: yes.
6. **"Kingmaker" achievements for each ending**, as three achievements (Thorn, Dew, Embers) plus "The honest crown". Recommended: yes. The alternative is a single desk-wide "every crown" achievement across runs, which needs engine work (#124).
