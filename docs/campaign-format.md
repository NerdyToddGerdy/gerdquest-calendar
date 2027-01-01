# Campaign JSON format

A campaign is one JSON object: the same thing the campaign studio edits and the
game loads. Start from the template,
[`src/create/campaign-template.json`](../src/create/campaign-template.json). It has
one day of each kind with placeholder text. The studio's **Campaign JSON**
section downloads it, downloads your draft, and replaces a draft with JSON you
paste or pick. "Start over from the template" renames every id after the draft's
title.

The exact rules are the schema in
[`packages/engine/src/engine/packSchema.ts`](../packages/engine/src/engine/packSchema.ts).
Saving a draft runs every check, and **Check and send** lists what to fix. This
page is the short version.

## The campaign

| Field | What it is |
| --- | --- |
| `id` | Lower-case letters, digits and dashes. It can't change once the campaign is published. Start every other id with it, so ids stay unique across campaigns. |
| `title`, `blurb` | The name, and one or two sentences for the New Campaign screen. |
| `rulesetId` | `modern`, `frontier` (ships and dogfights) or `classic`. |
| `packFormat` | `9`, the newest format. The studio sets it when it saves. |
| `authoredYear`, `firstDate` | The year the days are written for, and the date of day 1. Its weekday is the weekday every run starts on. |
| `weekendPages` | `true`: Saturday and Sunday share one page. |
| `pageCount` | The number of days in `pages`. |
| `heroIds` | Heroes a player may pick. Leave it out to offer the base heroes. |
| `theme` | How the campaign looks on the New Campaign screen: `scene`, `mood`, `tags` and `color` (`light` and `dark` hex colours). In the studio, also `cover` (`key`, `alt`): the Bookshop cover, an uploaded picture. Publishing moves it out of the pack and into the catalog listing's `cover`, next to `entry`, so players' packs and entries never carry it and older apps still read them. Without one, the listing uses the first page that has a picture. With no picture at all, the Bookshop draws `scene`. |
| `content` | The campaign's own `heroes`, `abilities`, `items`, `enemies` (foes), `friends` and, under frontier rules, `craft`. |
| `achievements` | Each one has `id`, `name`, `hint` and `text`, and `when` says what unlocks it: `{kind: "finish"}`, `{kind: "page", page}`, `{kind: "flag", id}`, `{kind: "daysPlayed", n}`, `{kind: "fightsWon", n}`, `{kind: "flagCount", prefix, n}` (at least n story flags starting with prefix) or, for a seasonal campaign, `{kind: "seasons", n}` (played in n different years: "Back next April"). |

## Days (`pages`)

Every day has an `id`, a `title`, a `scene` (the drawn background when there's
no picture), its `text`, and `steps`. Its date comes in `month` and `day`, and a
weekend page also has `span: 2`. The studio works these out for you. If you
write them by hand, they must follow from `firstDate` and `weekendPages`. Once a
campaign is published, add new days only at the end.

What the player does on a day depends on what else the day has:

| Kind | Add to the day |
| --- | --- |
| Story and choices | Nothing more: just `steps`. |
| Fight | `combat`: `enemies` (foe ids), `rounds`, `intro`, `winText`, `loseText`, and the effects in `win` and `lose`. |
| Shop | `shop.items`, a list of `{id, price}`. |
| Rest | `rest: true`. The hero gets back health and uses of their abilities. |
| Explore | `anyOrder: true`, so the steps can be done in any order. `icons` adds hidden finds on the picture: `{kind: "loot" or "pickpocket", x, y}`, as percent from the left and from the top. |
| Map | Give each option of a step an `at: {x, y}` (percent from the left and from the top). Each option then shows as a pin on the day's picture. |

A day can also have a `note` and an `image` (`{key, alt, frame?, focus?}`). Upload the picture
in the studio and it fills in the `key`, and picks the `frame` closest to the picture's shape:
`"wide"` (16:9), `"square"` or `"tall"` (3:4). Without a `frame` the scene is the classic 2:1
banner. The game crops the picture to its frame; `focus: {x, y}` (percent, like CSS
`object-position`; default the centre) says which part the crop keeps in view. Set both under
Days → Picture → Framing. Hidden finds and map pins are placed on the cropped view, so frame
the picture first.

`imageIf` gives a page other pictures, for a story that can go more than one way. It's a list of
images, each with an `if`: a story flag, a legacy mark, `won:<page id>` or `lost:<page id>`, or any of
them with `!` in front for "didn't happen". The first that fits replaces `image`, which the page still
needs for when none do. Pins and hidden finds stay at the same spots, so keep the same `frame`.

The game draws the player's hero in every scene, and the foes in a fight. `friends` adds up to two
people from `content.friends` (their ids, the one nearest the hero first), so none of them belong
in the day's picture itself.

`mount` names one more friend, whom the hero rides (they can't also be in `friends`). Everyone in the
scene is then in the air. Give the friend a picture of them flying to the right, and set their `seat`
(`x` and `y`, percent of the square the picture is centred in) to where the hero sits.

`weather` moves gently over the scene: `rain`, `snow`, `pollen`, `glints` or `smoke`. Players who turn
motion off don't see it, so the text can't rely on it.

## Steps, options and effects

- **A step** has an optional `title` and a list of `options`. With one option the player just does it; with several, the player picks one.
- **An option** has a `label`. It then has either:
  - a `result` (text) and `effects`; or
  - a roll: `check: {trait}` (`str`, `dex`, `con`, `int`, `wis` or `cha`) and `bands`. Each band has a `min` and/or `max` for the roll, plus its own `text` and `effects`.
- **Roll tags:** `check: {trait, tags: ["lockpick"]}`. An always-on (`passive`) ability whose `tags` share one with the roll adds its `bonus` to it. Any word works, as long as the roll and the ability use the same one.
- **Locking an option:** `requires: "flag-id"` makes it need a story flag or legacy mark; `"!flag-id"` makes it need that flag's absence. `"prefix*>=n"` counts instead: at least n flags or marks starting with prefix (`"tb_guest_*>=12"`), and the pack check makes sure the pages can set that many. Add `hideLocked: true` to hide the option instead of showing it locked.
- **Effects:** `{type, …}`. The common ones are:
  - `damage`, `heal`, `glint` (coin) and `virtue`, each with an `amount`;
  - `item`, with an `id` and an optional `qty`;
  - `flag` and `legacy`, each with an `id`;
  - `condition`, with `poisoned` and/or `cursed`;
  - `pageBonus`, with a `stat` and an `amount`;
  - `travel`, with `rations`;
  - `levelUp` and `boon`.

  The schema has the full list.

## Heroes, foes and items

These go under `content`. The template has one of each with every field it
needs. Hero `traits` are bonuses added to the hero's d20 rolls: 0 is average,
and the built-in heroes range from −1 to +3. Foes have `ac`, `toughness`,
`hits` and `dmg`, and `boss: true` for one that's drawn large with a Boss tag.
Friends have an `id`, a `name`, an `image` and, to be ridden, a `seat`. Items have a `kind`: `heal`, `slotDie`, `pageBonus`, `boon`,
`reroll`, `ration`, `cure`, `gear` or `upgrade`. Each kind has its own fields.
