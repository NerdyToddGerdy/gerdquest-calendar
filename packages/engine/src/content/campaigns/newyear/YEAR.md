# The Stopped Year: the January campaign

A **seasonal** campaign (#127): 31 pages, one a day from January 1 to 31. It can be started from January 1 until February 7 (a week after the last page, `SEASON_GRACE_DAYS`). Every run begins on January 1, and it comes back every year: each January is a new run, and earlier runs stay on the desk. The engine side is `season` on the catalog entry and the season window in `engine/campaign.ts`.

New Year's customs are public folklore: midnight bells, first-footing (the first visitor of the year carrying coal, salt and bread), wassailing the orchards, and the year's first full moon. **Every named character, place, creature and plot beat here is original to GerdQuest Calendar**: Tickwell, Old Tolly and its year-wheel, the Lingering Year, the Unwound Watchman, the Wolf Moon, the Hall of Last Year, Dimity Larch, the Doorwarden of Two Faces, Mab Russet and the Grandmother Pippin.

## The story

At midnight Old Tolly, the great clock of Tickwell, struck twelve and then thirteen. The town is stuck in the last night of December. The Lingering Year, an old traveller in a coat of 365 pockets, took the twelve teeth of the clock's year-wheel because once a year is over, nobody remembers it. The hero is Tickwell's first-footer and carries the new year in, one page a day: back from the Watchman, the orchards, the moor and the Hall of Last Year with all twelve teeth, up the clock face, and a last fight with the Lingering Year. It ends gently: on the first true morning, you thank her or see her off.

| Pages | Beat | Boss |
|---|---|---|
| 1–7 | The thirteenth stroke: resolutions, the first threshold, the town on repeat, Old Tolly's empty year-wheel, the bell-ringer's boy | The Unwound Watchman (7) |
| 8–14 | Up the valley: the sleeping orchard, frost moths, the wassail, tracks under a missing moon | The Wolf Moon (14) |
| 15–21 | The road the moon shows, the Hall of Last Year, kept days, the jar with your name, unfinished things, Dimity's kitchen | The Doorwarden of Two Faces (21) |
| 22–31 | Through the door, home through the snow, tick-imps, up the clock face, half a town awake, setting the wheel, the Lingering Year | The Last Stroke of the Old Year (30); page 31 is the first morning |

Rest pages on 6, 13, 20 and 27 (shops); level-ups on 13 and 20 (level 3 cap). Heroes are chosen at the start: Dunstan Ash (Chimney Sweep), Hesper Quill (Clockwright), Merry Applegarth (Wassailer), Wenna Starling (Almanac Keeper). The first-footer's gifts are the start items: coal (thrown for damage), salt (a die for a check or Defense) and bread (healing). Modern rules. No page text names a weekday (the 1st falls on a different weekday every year) or a hero (whoever you play, it's "you").

## Resolutions

On page 1 the hero writes three resolutions: be braver, be kinder, be wiser. Each is tested three times, on pages 5, 15, 25 (braver), 9, 18, 26 (kinder) and 11, 16, 28 (wiser). A test adds one more option, "Keep your resolution to be …", which is harder or costs something now and pays more. There is always another way through, and skipping it is never a failure.

Keeping a resolution at all three tests sets `jy_<r>_kept`: the second and third tests come in two versions that read the same (`requires` on a story flag, `hideLocked` so only the one that applies is shown), so the flag chain `jy_<r>1` → `jy_<r>2` → `jy_<r>_kept` only completes if every test was kept. Page 31 looks back on each resolution with one line or the other, and keeping all three earns **Every resolution kept**.

## Rewards (earned by play only)

- Keepsakes at 3 / 7 / 14 / 21 / 31 days: the first-footer's coal, a spare cog from Old Tolly (the weekly reroll), a wassail cup, a key from the Hall of Last Year, the first page of the new almanac.
- Looks: Almanac paper, Midnight edge, Frost-silver dice. Tokens: Clock-face rim, Midnight-gold rim, Thirteenth-bell emblem.
- Achievements: **A new year begun** (finish), **Every page on its day** (play all of January 1–31), **Every resolution kept**, **Back next January** (runs in two different Januarys).

## Balance

`SIM_RUNS=200 SIM_CAMPAIGNS=newyear npm run sim`. See "The Stopped Year" in `docs/balance/REPORT.md`.
