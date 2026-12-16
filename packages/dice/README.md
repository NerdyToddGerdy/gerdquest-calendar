# @gerdquest/dice

The game's 3D physics dice. They are thrown across the screen, bounce and land
on the number the game already rolled.

## Where this code comes from

`src/*.js` and `src/const/*.js` are copied from
[dice-box-threejs](https://github.com/3d-dice/dice-box-threejs) by Frank Ali /
3D Dice, MIT License (see `LICENSE`, which must stay with this code).

- **Upstream:** 3d-dice/dice-box-threejs, commit `6945e00` (version 0.0.12).
- **Our fork:** [NerdyToddGerdy/dice-box-threejs](https://github.com/NerdyToddGerdy/dice-box-threejs),
  kept so the original history survives even if upstream goes away.
- The copy lives here so the game never depends on fetching it.

## What we changed

Every change in the copied files is marked with a `GerdQuest:` comment.

- `DiceBox.js`:
  - Accepts an element as well as a selector.
  - Uses physical light units for three.js r155+ (`decay = 0`, intensity × π).
  - Adds `destroy()`, which removes the resize listener and frees the WebGL context.
- `DiceFactory.js`: face textures are marked sRGB for three.js r152+.
- Not copied:
  - **The sounds** in the upstream `public/sounds`: their origin and license aren't stated.
  - **The image textures** in `public/textures`: the game uses plain colours, taken from the player's dice style.

## How the game uses it

`src/dice.ts` is the only entry point.

- `createTray(container)` sets up the 3D table in a container.
- `throw(dice, look)` throws the dice and resolves when they're at rest.
- `supports3d()` reports whether the browser can draw them (WebGL).

The numbers come from the game's seeded rolls. They are passed in the
library's forced-result notation (`1d20+1d8@17,5`). The library runs the
physics, then relabels the faces so the die that lands shows that number.

The game loads this package on a player's first roll (a lazy chunk). It
isn't part of the first download.

## Licenses in the built game

The build strips license comments from scripts. So the MIT notices for this
code, three.js and cannon-es ship as files in `public/licenses/`, the way the
fonts' licenses sit in `public/fonts/`.
