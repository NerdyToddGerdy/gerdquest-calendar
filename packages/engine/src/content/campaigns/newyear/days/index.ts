// The Stopped Year: thirty-one pages, one a day from January 1 to 31. No
// weekend pages: every day of the month has its own page. Bosses on the 7th,
// 14th, 21st and 30th; the 31st is the first true morning of the year.
//
// Resolutions: on page 1 the hero writes three (braver, kinder, wiser). Each
// is tested three times; the test adds a harder "Keep your resolution" option
// worth more. Keeping one every time sets `jy_<r>_kept`, which page 31 and the
// "Every resolution kept" achievement read. Skipping it is never a failure.
import type { Day, Effect, Option, Step } from '../../../../engine/types'
import { withOpenings } from '../../../openings'
import { OPENINGS } from './openings'
import { boss, buff, check, check3, dmg, fight, gold, haven, heal, item, page, plain, task, travel, virtue, type Draft } from '../../emberroad/days/build'

const SHOP_TOWN = [
  { id: 'jy_bread', price: 5 },
  { id: 'jy_cake', price: 4 },
  { id: 'ration', price: 2 },
  { id: 'jy_muffler', price: 14 },
  { id: 'jy_furcap', price: 12 },
]
const SHOP_CIDERHOUSE = [
  { id: 'jy_cider', price: 9 },
  { id: 'jy_bread', price: 5 },
  { id: 'jy_salt', price: 5 },
  { id: 'jy_pattens', price: 16 },
  { id: 'jy_gloves', price: 15 },
]
const SHOP_KITCHEN = [
  { id: 'jy_cider', price: 9 },
  { id: 'jy_coal', price: 5 },
  { id: 'jy_cake', price: 4 },
  { id: 'ration', price: 2 },
]

// ---------- resolutions ----------
export type Resolution = 'brave' | 'kind' | 'wise'
export const RESOLUTIONS: Resolution[] = ['brave', 'kind', 'wise']
const RESOLUTION_WORD: Record<Resolution, string> = { brave: 'braver', kind: 'kinder', wise: 'wiser' }

/** The flag set when a resolution was kept at every one of its three tests. */
export const keptFlag = (r: Resolution) => `jy_${r}_kept`

const withFlag = (o: Option, id: string): Option => {
  const f: Effect = { type: 'flag', id }
  return o.bands ? { ...o, bands: o.bands.map((b) => ({ ...b, effects: [...(b.effects ?? []), f] })) } : { ...o, effects: [...(o.effects ?? []), f] }
}

/**
 * The "Keep your resolution" option for test `n` (1–3) of resolution `r`.
 * Taking it at every test chains `jy_<r>1` → `jy_<r>2` → `jy_<r>_kept`. Later
 * tests come in two versions (with and without the chain so far) that read the
 * same; only the one that applies is shown.
 */
function keep(r: Resolution, n: 1 | 2 | 3, o: Option): Option[] {
  const labelled = { ...o, label: `Keep your resolution to be ${RESOLUTION_WORD[r]}: ${o.label}` }
  if (n === 1) return [withFlag(labelled, `jy_${r}1`)]
  const before = `jy_${r}${n - 1}`
  const next = n === 2 ? `jy_${r}2` : keptFlag(r)
  return [
    { ...withFlag(labelled, next), requires: before, hideLocked: true },
    { ...labelled, requires: `!${before}`, hideLocked: true },
  ]
}

/** A step where you pick one option. Unlike `pick`, labels aren't lettered here: the page letters what it shows. */
const choose = (title: string | undefined, ...options: (Option | Option[])[]): Step => ({ title, options: options.flat() })

/** Page 31's look back at one resolution: one line if it was kept every time, another if not. */
function lookBack(r: Resolution, kept: [string, string, Effect[]], tried: [string, string]): Step {
  return {
    title: `Be ${RESOLUTION_WORD[r]}`,
    options: [
      { label: tried[0], result: tried[1], requires: `!${keptFlag(r)}`, hideLocked: true },
      { label: kept[0], result: kept[1], effects: kept[2], requires: keptFlag(r), hideLocked: true },
    ],
  }
}

export const DRAFTS: Draft[] = [
  // ---- Week one: the thirteenth stroke ----
  page('The Thirteenth Stroke', 'jy_town',
    'Last night the great clock of Tickwell, that everyone calls Old Tolly, struck twelve, and the whole town cheered the new year in. Then it struck thirteen. This morning every calendar in every kitchen says December 31st again, the bonfire on the square has lit itself, and the band is tuning up for the same last dance. Nobody has crossed a threshold since midnight. By old custom the first-footer goes first, carrying coal, salt and bread, and this year the first-footer is you.',
    [
      task('1. Write your resolutions', plain('Open a fresh almanac and write three lines at the top', 'Be braver. Be kinder. Be wiser. You underline each one twice. Somewhere in the month ahead, each of them is going to be tested.')),
      choose('2. Cross the first threshold',
        check('Knock at the clockmaker’s door and step in, left foot first', 'cha', ['social'], 'Nobody answers. You let yourself in, feeling foolish, and put the coal on a cold hearth.', ['The clockmaker opens the door in her nightcap, sees the coal and the salt and the bread, and bursts into tears of relief. “Somebody remembered,” she says.', [virtue(1), gold(2)]]),
        check('Carry the gifts the old way: across the square before the first bell', 'wis', ['lore', 'travel'], ['The square is iced over. You arrive with the bread squashed and your knees bruised.', [dmg(1)]], ['You walk the old path across the square, and for a moment, as you step over the clockmaker’s threshold, you hear a single tick from the tower, as if something stirred.', [buff('roll', 1)]]),
      ),
    ],
    { note: 'A month-long event: one page a day until January 31. Your three resolutions will each be tested three times.' }),
  page('The Same Last Night', 'jy_town',
    'All day Tickwell does exactly what it did yesterday. The baker burns the same batch of buns at the same minute. The same dog chases the same cat up the same lamppost. At dusk the band strikes up the same last dance of the year, and the same couple trip over the same loose cobble. Nobody but you seems to notice. Nobody but you, and Old Tolly’s hands, which have not moved from one minute past twelve.',
    [choose('Choose one',
      check('Ask around: does anyone remember yesterday?', 'cha', ['social'], 'People smile politely and tell you it’s New Year’s Eve, of course it is, haven’t you heard the band?', ['The baker’s girl, Posy, frowns. “I dreamed I burnt these already,” she says. “Twice.” She gives you a bun that isn’t burnt.', [heal(1), buff('roll', 1)]]),
      check('Watch the clock tower until something happens', 'wis', ['perception'], 'Nothing happens for hours. Your neck aches.', ['At the very moment the dance ends, a thin grey mist leaks out of the tower’s louvres and drifts down into the square. Where it touches people, they start the evening over.', [buff('roll', 1)]]),
    )]),
  fight('Stale Hours', 'jy_town',
    'You follow the grey mist down an alley, and it gathers itself up into two shapes the height of a child: wisps of fog playing the same scrap of last year over and over, a summer picnic, a wedding toast, laughter that always stops in the same place. When they see you, they come for you, to play you over and over too.',
    ['jy_stalehour', 'jy_stalehour'], 2,
    'Stale Hours! Don’t let them catch you in a loop.',
    ['The last Stale Hour unravels into a puff of cold air, and somewhere a dance stops halfway through, for the first time in two days.', [gold(3)]],
    ['They catch you for a while. You find yourself walking down the same alley three times before you shake them off.', [dmg(1)]]),
  page('Old Tolly', 'jy_clockworks',
    'The tower door is unlocked. Inside, Old Tolly is a cathedral of brass: wheels as tall as houses, a pendulum as long as a street, all of it still and cold. Tickwell’s clockmaker, old Mistress Gearing, is sitting on the bottom step with her head in her hands. “The year-wheel,” she says. “Twelve teeth, one for every month. Someone took the lot. Without them, it can’t turn past midnight.”',
    [choose('Choose one',
      check('Climb up to the empty year-wheel and look for clues', 'dex', ['physical'], ['A rung gives way and you drop a long way onto a beam. Nothing broken. Probably.', [dmg(2)]], ['On the hub of the empty wheel there are marks in the frost: twelve small, careful fingerprints, and a long scuff, as if from the hem of a very heavy coat.', [buff('roll', 1)]]),
      check('Ask Mistress Gearing who could do such a thing', 'int', ['lore'], 'She only shakes her head. Nobody she knows could lift those teeth.', ['“Nobody,” she says, “who wanted the year to end.” She gives you her spare oilcan. “You’ll need it in there.”', [gold(2)]]),
    )]),
  page('The Bell-ringer’s Boy', 'jy_town',
    'There’s shouting in the square. The bell-ringer’s apprentice, a boy called Jory, climbed the outside of the bell tower at midnight to see why the bell rang thirteen, and has been stuck on a ledge halfway up ever since, frozen to the stonework, while the same night happens below him. The wind is getting up.',
    [choose('Get him down',
      check('Fetch the longest ladder in Tickwell', 'con', ['physical'], ['The ladder is heavy and the ice is slick. By the time you get it there, your arms are shaking and Jory is crying.', [dmg(1)]], 'The ladder just reaches. Jory comes down it backwards, very slowly, and hugs the bottom rung.'),
      check('Talk him down, one handhold at a time', 'cha', ['social'], 'He won’t move. In the end the bell-ringer goes up for him with a rope.', ['Step by step, hold by hold, you talk him down the stonework. At the bottom he gives you his lucky farthing.', [gold(2), virtue(1)]]),
      keep('brave', 1, check('Climb up the ice after him, in the wind', 'str', ['physical'], ['The wind tears at you, and you lose your grip once and catch it again. You both get down, but your hands are raw.', [dmg(2), virtue(1)]], ['You climb the frozen stonework, take Jory on your back, and climb down again. The whole square, which has been dancing the same dance all night, stops and cheers.', [virtue(2), gold(4)]], 12)),
    )]),
  haven('The Wound Spring', 'jy_inn',
    'The Wound Spring is the oldest inn in Tickwell, all low beams and a fire that has burned since before the clock was built. The landlord, Barnaby Pettle, has served the same last-night supper three nights running and is starting to wonder about it. He puts a mug in your hand and doesn’t charge you.',
    { shop: SHOP_TOWN, icons: [{ kind: 'pickpocket', x: 28, y: 66 }], note: 'Rest and resupply.' }),
  boss('The Unwound Watchman', 'jy_town',
    'At midnight, the same midnight again, the clockwork night-watchman comes clanking round the corner of the square: eight feet of brass, a lantern for a face, a key the size of an oar sticking out of his back. He has walked last year’s final round so many times the cobbles are worn into grooves. “Midnight, and all’s well,” he says. Then he sees you, out after the bell, and his lantern turns red.',
    'jy_watchman', 3,
    'The Watchman raises his halberd!',
    ['You wind his key the right way round, and the Watchman stops, ticks twice, and sits down on the steps of the town hall. “Midnight,” he says, puzzled. “And then what?” In his lantern, something glitters: a single brass tooth, as long as your hand.', [gold(5), item('jy_bread')]],
    ['He drives you off the square with his halberd and walks on round his round. But as he turns the corner something drops from his lantern and rings on the cobbles: a single brass tooth.', [dmg(2)]]),

  // ---- Week two: the wassail orchards ----
  page('Up the Valley', 'jy_orchard',
    'The tooth is one of Old Tolly’s twelve. Mistress Gearing turns it over in her hands and says the Watchman only ever walked one road out of town at night: up the valley to the orchards, where the wassail is sung every January to wake the apple trees. You pack food for a long, cold walk.',
    [task('Travel', check3('Follow the frozen cart track up the valley', 'con', ['travel'], ['The snow is deep and the track is lost twice. You arrive at dusk, soaked to the knee.', [travel(1), dmg(1)]], ['A long, cold walk between the hedgerows, but you keep the track.', [travel(1)]], ['A carter going the same way gives you a ride on the back of his sledge, and half a pie.', [travel(1), heal(2)]]))]),
  page('The Sleeping Orchard', 'jy_orchard',
    'The orchards climb the valley side in long rows, every tree black and bare. By now, Old Mab Russet tells you, they should be singing with sap, ready to be wassailed, but they won’t wake while the year is stuck. Mab is ninety and keeps the oldest tree, the Grandmother Pippin. Her grandchildren are cold and the woodpile is low.',
    [choose('Choose one',
      check('Cut wood for the wassail fire', 'str', ['physical'], ['The axe-head flies off and you spend an hour finding it in the snow.', [dmg(1)]], ['By dark there’s a woodpile as tall as Mab, and a fire going that you can see from the next valley.', [gold(3)]]),
      check('Ask Mab what the trees need', 'wis', ['lore'], 'She tells you, at length, and you lose the thread somewhere around her grandmother’s grandmother.', ['“A song, and cider at the roots, and toast in the branches for the robins,” she says. “And a year to wake up into.” She gives you a cup of last year’s cider.', [item('jy_cider')]]),
      keep('kind', 1, plain('Give the children your bread and your scarf, and sit with them by the fire', 'You go hungry and cold for a night, and Mab’s grandchildren tell you every story they know. In the morning Mab presses something into your hand: a carved wooden cup that smells of cloves.', [dmg(1), virtue(2), heal(3), gold(3)])),
    )]),
  fight('Frost Moths', 'jy_orchard',
    'That night, the lanterns in the orchard start going out, one row at a time. Something pale is drifting between the trees, settling on the lantern glass and drinking the light out of it: moths, each as big as your hand, with wings of hoarfrost.',
    ['jy_frostmoth', 'jy_frostmoth'], 2,
    'Frost Moths! Keep a light lit.',
    ['The last moth crumbles to frost and blows away, and the lanterns flicker back on, one by one, all down the rows.', [gold(3)]],
    ['They drink your lantern dry and flutter off up the hill. You finish the night in the dark, by the fire.', [dmg(1)]]),
  page('The Wassail', 'jy_orchard',
    'The whole valley comes up the hill for the wassail, with pots and pans and lanterns and a bowl of cider the size of a cartwheel. Everyone looks at the Grandmother Pippin, and then, somehow, at you. The old words of the song are in a book in Mab’s cottage, but nobody can remember the tune.',
    [choose('Lead the wassail',
      check('Sing what you can remember, loud', 'cha', ['social'], 'You get the words wrong and the tune wronger. The tree stays asleep, but the crowd enjoys it.', ['You sing, and the valley sings with you, and at the last line the Grandmother Pippin’s bark creaks, and one tiny bud opens on the lowest branch.', [virtue(1), gold(3)]]),
      check('Bang the pots and fire the guns to scare off whatever is keeping it asleep', 'str', ['physical'], ['A pan lid catches you on the ear.', [dmg(1)]], 'The noise rolls round the valley and back. Somewhere up on the moor, something howls in answer.'),
      keep('wise', 1, check('Read the old words in Mab’s book first, and learn the tune from the oldest singer there', 'int', ['lore'], 'It takes so long that half the valley has gone home to bed by the time you’re ready. You sing it for the ones who stayed, and the tree sighs in its sleep.', ['You find the tune in the old book, written in a way nobody has read for a hundred years, and teach it to the whole hill. When the valley sings it, every tree in the orchard creaks, and the Grandmother Pippin drops something heavy into the snow at your feet: a second brass tooth.', [virtue(1), gold(4), buff('roll', 1)]])),
    )]),
  page('Tracks under the Moon', 'jy_moonhills',
    'The year’s first full moon should have risen last night. It didn’t. Up on the moor above the orchards there are tracks in the snow, wolf tracks, but as wide as a cartwheel, and beside them the prints of a pack of smaller dogs, so light they barely dent the crust.',
    [choose('Choose one',
      check('Follow the big tracks up the moor', 'wis', ['travel', 'perception'], ['You lose them in a drift and spend an hour walking in a circle.', [dmg(1)]], ['The tracks lead to a ring of standing stones at the top of the moor, and at its centre the snow is pressed flat, as if something huge sleeps there in the day.', [buff('roll', 1)]]),
      check('Ask Mab’s shepherd what lives up on the moor', 'cha', ['social'], '“Nothing,” he says, much too quickly.', ['“Nothing you’d want to meet in the dark of the moon,” he says, and gives you his sheepdog’s spare collar, a heavy iron thing with a bell on it. “The hounds don’t like bells.”', [gold(2)]]),
    )]),
  haven('The Cider House', 'jy_orchard',
    'The cider house at the top of the orchard is warm and sweet-smelling and full of barrels. Mab’s family put you in the best chair, by the press, and won’t hear of you going up the moor tonight. “Tomorrow,” Mab says. “Tomorrow it’s full, if it’s anything. You’ll want your strength.”',
    { shop: SHOP_CIDERHOUSE, level: 'Two weeks of a year that won’t start, and you’re still on your feet. You feel steadier than you did on New Year’s morning.' }),
  boss('The Wolf Moon', 'jy_moonhills',
    'At midnight the hounds come down the moor in a pale tide, and behind them, out of the ring of stones, rises the wolf. It is white as snow and big as a barn, and its eyes are two full moons. It swallowed the January moon, Mab whispers behind you, so that nobody would ever see the year’s first full moon rise, and the month could never really begin.',
    'jy_wolfmoon', 3,
    'The Wolf Moon howls, and the hills howl back!',
    ['With a last blow the great wolf staggers, and opens its jaws, and out of them rolls the moon, small and cold and silver, up and up into the sky where it belongs. The hounds melt to moonlight. Where the wolf lay, half-buried in the snow, are a third and a fourth brass tooth.', [gold(5), item('jy_cider')]],
    ['The wolf drives you down the moor and back to the cider house. But at dawn its tracks lead away north, and left in the snow behind it are two brass teeth.', [dmg(2)]]),

  // ---- Week three: the Hall of Last Year ----
  page('The Road the Moon Shows', 'jy_moonhills',
    'With the moon back in the sky, its light picks out something nobody in the valley has seen before: a road, silver and narrow, running north across the moor to a house on the far ridge with every window lit. That is where the teeth went, Mab says, and that is where the old year lives. Halfway there, the road crosses a ravine on one fallen pine.',
    [choose('Cross the ravine',
      check('Go the long way round, down and up the ravine sides', 'con', ['travel'], ['It takes all day and most of your skin.', [dmg(2), travel(1)]], ['Long and cold and slow, but safe.', [travel(1)]]),
      check('Find another crossing upstream', 'wis', ['perception', 'travel'], 'There isn’t one. You come back to the pine anyway, and cross it on your hands and knees.', ['A mile upstream the ravine narrows to a frozen waterfall you can walk across. You find a fox’s stash of somebody’s lost coins under the ice.', [gold(3)]]),
      keep('brave', 2, check('Walk across the fallen pine, upright, in the moonlight', 'dex', ['physical'], ['Halfway across the pine rolls, and you drop and cling to it and inch the rest of the way. You make it.', [dmg(1), virtue(1)]], ['You walk across the pine as if it were a garden path, and on the other side you laugh out loud, because last year you wouldn’t have.', [virtue(2), buff('roll', 1), gold(2)]], 12)),
    )]),
  page('The Hall of Last Year', 'jy_hall',
    'The house on the ridge has no lock. Inside is a hall so long you can’t see the end of it, and on its shelves, from floor to rafters, are jars: thousands of glass jars, each with a label and a lid, each holding a day of last year. A wet afternoon in March. A wedding in June. Somewhere among them, you’re sure, are the rest of Old Tolly’s teeth.',
    [choose('Choose one',
      check('Search the shelves, jar by jar', 'int', ['lore'], 'There are too many. By evening you have read a thousand labels and found nothing.', ['You notice that the labels run in order of the year, and that in each month there is one jar with no label at all. In the first of them is a brass tooth.', [buff('roll', 1)]]),
      check('Listen for ticking', 'wis', ['perception'], 'All you can hear is the jars: a faint chatter of rain and laughter and church bells.', ['Under the chatter of the jars, far down the hall, something is ticking. Brass teeth, you think. You walk towards it.', [buff('roll', 1)]]),
      keep('wise', 2, check('Read the housekeeper’s ledger by the door before touching anything', 'int', ['lore'], 'The ledger is long and the handwriting cramped. You learn a great deal about jam.', ['The ledger lists every jar in the hall and where it stands. Near the end, in a different hand: “Twelve teeth: kept safe, so that the year can stay.” Beside it, the shelf numbers. You take the ledger with you.', [virtue(1), gold(3), buff('roll', 1)]])),
    )]),
  fight('Kept Days', 'jy_hall',
    'A jar falls from a shelf behind you and shatters. Out of it climbs a day, a whole hot day in the middle of last June, shaped like a person and furious at being bottled up. It knocks down another shelf, and another day gets out.',
    ['jy_keptday', 'jy_keptday'], 2,
    'Kept Days! Get them back on the shelves.',
    ['You herd the last of the escaped days into an empty jar and screw the lid on tight. The hall goes quiet again. In the broken glass is a fifth brass tooth.', [gold(3)]],
    ['The days run off down the hall, knocking things over. When the noise stops you find a brass tooth among the broken glass, and a great many apricot stones.', [dmg(1)]]),
  page('The Jar with Your Name', 'jy_hall',
    'On a shelf at eye height is a jar with your own name on it. Inside is the best day you had last year, the very one, gold and warm and humming to itself. Behind it, half-hidden, sits a sixth brass tooth. While you look at it, the housekeeper of the hall shuffles up: a small, worried ghost in an apron, called Dimity Larch, who says she only does what her mistress tells her.',
    [choose('Choose one',
      plain('Open your jar and live your day again for a minute', 'For one minute you are there again, last year, and everything is fine. It is wonderful. When the lid goes back on, you feel a little sad and much warmer.', [heal(4), gold(2)]),
      check('Ask Dimity about her mistress', 'cha', ['social'], 'Dimity bobs and flutters and won’t say a word against her.', ['“She was such a good year,” Dimity says, wringing her apron. “She doesn’t want to be forgotten. That’s all. Nobody remembers a year once it’s gone.” She gives you a key, very small and black.', [buff('roll', 1)]]),
      keep('kind', 2, plain('Help Dimity sweep up the broken jars before you take anything', 'It takes all afternoon. Dimity tells you about every day you sweep up, and by the end she’s smiling. She makes you tea, and when you go she says, “Be gentle with my mistress. She’s only frightened.”', [virtue(2), heal(2), gold(2)])),
    )]),
  fight('Unfinished Things', 'jy_hall',
    'At the end of the hall is a store-room of everything last year started and never finished. A half-knitted scarf twenty yards long. A rowing boat with no bottom. A letter that stops mid-sentence. They don’t like being reminded, and they come off the shelves at you all at once.',
    ['jy_unfinished', 'jy_tickimp'], 2,
    'Unfinished Things! They want to be finished, or nothing.',
    ['The last of them falls still. Behind them, on a hook, hangs a ring with five more brass teeth on it, almost the whole year.', [gold(4)]],
    ['You get past them in the end, though the scarf takes some unwinding. Five brass teeth are on a hook behind them, almost the whole year.', [dmg(2)]]),
  haven('Dimity’s Kitchen', 'jy_hall',
    'Dimity won’t let you go on without a proper meal. Her kitchen at the back of the hall is warm and smells of baking, and every pan hangs exactly where it was last January. She feeds you, and fusses, and says the only way on is through the door at the end, and that the Doorwarden has never yet let anybody pass.',
    { shop: SHOP_KITCHEN, level: 'Three weeks into the year that won’t begin, and you have walked further and fought harder than you did all last year. You feel it.' }),
  boss('The Doorwarden of Two Faces', 'jy_door',
    'The last door of the hall is a great arch of old stone, and it is also a face. Two faces: one looking back into the hall, at all of last year, and one looking forward, out into the dark where the new year waits. “Back,” says the face that looks back. “Forward,” says the other. They have not agreed on anything for a very long time, and while they argue, nobody passes. Then they both notice you.',
    'jy_doorwarden', 3,
    'The Doorwarden turns both its faces on you!',
    ['You strike the arch between the two faces, and they stop arguing. “Well,” says the one that looks back. “Well,” says the other, “it’s time.” The door swings open, and in the keystone, the twelfth tooth gleams.', [gold(6), item('jy_tooth')]],
    ['The Doorwarden shoves you back down the hall with a sound like a rockfall. But while its faces argue about whether to finish you off, Dimity slips past and prises the twelfth tooth out of the keystone for you.', [dmg(2)]]),

  // ---- Week four: the stopped clock ----
  page('Through the Door', 'jy_door',
    'Through the door there is no hall, only the moor in the dark, and very far off, the lights of Tickwell. But for one moment as you step through, you see the year ahead laid out like a road: spring coming up the valley, a summer, an autumn, and every one of them blank and new and waiting to be written.',
    [choose('Choose one',
      check('Look hard at the year ahead, and remember what you see', 'wis', ['perception'], 'It’s gone too quickly. All you remember is that it looked bright.', ['You see a lot of things you can’t make sense of yet, and one you can: the town of Tickwell under snow, and Old Tolly, and a light in the tower window. Somebody is up there, waiting.', [buff('roll', 1)]]),
      plain('Count the teeth again', 'Twelve teeth, one for every month, wrapped in your scarf. They tick faintly against each other, out of time.', [heal(2)]),
    )]),
  page('Home Through the Snow', 'jy_town',
    'You walk back across the moor all day and all night, with twelve brass teeth ticking in your pack. Behind you, the lights of the Hall of Last Year go out one window at a time, and the house on the ridge is gone. Somebody has left it, you think, and is walking ahead of you, down to Tickwell.',
    [task('Travel', check3('Make the long walk home', 'con', ['travel'], ['A blizzard catches you on the moor and you dig in under a wall until it passes.', [travel(1), dmg(2)]], ['Long and cold, but the moon lights the way.', [travel(1)]], ['Mab’s carter finds you on the valley road and won’t take no for an answer. You ride the last miles asleep on a sack of apples.', [travel(1), heal(3)]]))]),
  fight('Tick-Imps in the Works', 'jy_clockworks',
    'Old Tolly’s tower is full of noise when you get back: a scrabbling and gnawing in the works. While you were away, tick-imps have moved in, nesting in the cold gears, eating the oil, and they do not want the clock to start again.',
    ['jy_tickimp', 'jy_tickimp'], 2,
    'Tick-Imps! Clear the works.',
    ['The last imp drops off a gear-tooth and scuttles out of a crack in the wall, squeaking. The works are clear.', [gold(3)]],
    ['They bite your fingers and steal your oilcan, but in the end they get bored and leave. The works are clear, if a little chewed.', [dmg(1)]]),
  page('Up the Clock Face', 'jy_clockworks',
    'The stair inside the tower has collapsed under the weight of three nights of ice. The only way to reach the year-wheel at the top is to go up the outside: the great white face of Old Tolly, with its iron numbers and its two stopped hands, in a wind that wants you off it.',
    [choose('Get to the top',
      check('Rebuild the stair from beams in the works', 'int', ['lore'], ['It takes all day and a dropped beam on your foot.', [dmg(2)]], 'It takes all day, but the stair you build is better than the old one.'),
      check('Wait for the wind to drop, and go up the inside on ropes', 'wis', ['perception'], ['It doesn’t drop. You go up anyway in the dark, and slip twice.', [dmg(2)]], ['The wind drops at dusk, as you knew it would. You go up the ropes slow and steady.', [heal(1)]]),
      keep('brave', 3, check('Climb the clock face, now, number by iron number', 'str', ['physical'], ['The wind takes you off the number six and you hang from the minute hand by one arm, and pull yourself up. You make it to the top, shaking and very proud.', [dmg(2), virtue(1)]], ['You climb Old Tolly’s face from six to twelve in the teeth of the wind, and stand on the top of the hour hand looking out over the town. Below, very small, somebody is cheering.', [virtue(2), gold(4), buff('roll', 1)]], 12)),
    )]),
  page('Half a Town Awake', 'jy_town',
    'You fit the first six teeth before dark, and something extraordinary happens: half of Tickwell wakes up. The east side of the square has January 1st on its calendars and frost on its windows. The west side is still dancing the last dance of December. And in the middle, on a bench, sits old Silas Fenn the miller, who doesn’t want either.',
    [choose('Choose one',
      check('Get on with fitting the teeth', 'dex', ['physical'], ['A tooth slips and slices your thumb.', [dmg(1)]], 'Two more teeth go in, and the line between the old year and the new creeps across the square.'),
      check('Explain to the west side what’s going on', 'cha', ['social'], 'They don’t believe you. Why would they? It’s New Year’s Eve.', ['They don’t believe you, but they come to the line in the middle of the square to see, and step across, and laugh, and step back.', [gold(2)]]),
      keep('kind', 3, plain('Sit with Silas on the bench and let him talk', 'Silas tells you about last year. It was the last one he had with his wife, and he doesn’t want it to end, because then it will be over. You don’t try to fix it. You just listen until he’s finished, and then you walk with him to the line in the middle of the square, and he steps over it himself.', [virtue(3), heal(2)])),
    )]),
  haven('The Wound Spring, Once More', 'jy_inn',
    'Barnaby Pettle’s calendar says January now, and he could not be happier about it. He feeds you twice, and makes you take a parcel of food for the tower, and tells everyone in the inn who will listen that you’re the best first-footer Tickwell ever had.',
    { shop: SHOP_TOWN, note: 'Rest and resupply. The last rest before the end.' }),
  page('Setting the Wheel', 'jy_clockworks',
    'The last four teeth won’t go in. Every time you fit one, another drops out, as if the wheel can’t decide which month should come next. Mistress Gearing is at your elbow, and so, now, are Barnaby and Mab and half of Tickwell, all with an opinion.',
    [choose('Choose one',
      check('Keep trying them, one by one, until they stay', 'dex', ['physical'], ['It takes all night, and you lose one down the works and have to go down after it.', [dmg(2)]], 'Near dawn, by sheer stubbornness, all twelve are in.'),
      check('Ask everyone to be quiet and listen to the wheel', 'wis', ['perception'], 'It’s too loud in the tower to hear anything.', ['In the quiet you can hear it: each tooth ticks a little differently. You fit them by ear, and they stay.', [buff('roll', 1)]]),
      keep('wise', 3, check('Stop, open your almanac, and work out the order of the months from the old calendar', 'int', ['lore'], 'It takes hours. When you finally fit them in order the wheel turns half a notch and stops, but the teeth stay in.', ['It is all there in the almanac: the order of the months, and which tooth is which. You set the twelve in the right order the first time, and Old Tolly’s whole works give a long, slow shudder, like something waking up.', [virtue(1), gold(4), buff('roll', 1)]])),
    )]),
  page('The Lingering Year', 'jy_clockworks',
    'Old Tolly’s hands are moving now, very slowly, towards one o’clock. And at the top of the tower, by the great wheel, there’s somebody waiting: an old woman in a long brown coat stitched all over with pockets, three hundred and sixty-five of them. Something in every one. She looks at the wheel, and at you, and she says, quite kindly, “I had such a good year. Why should it have to end?”',
    [choose('Choose one',
      check('Ask her why she took the teeth', 'wis', ['social'], 'She only shakes her head and looks at the clock.', ['“Because once I’m gone, nobody remembers,” she says. “A year is only a number afterwards. All those days.” She touches the pockets of her coat, one after another.', [buff('roll', 1)]]),
      check('Tell her about the year ahead', 'cha', ['social'], '“I know,” she says. “It will be lovely. It won’t be me.”', ['You tell her what you saw through the door. She listens to all of it, and for a moment she smiles. Then the clock ticks, and she remembers what it’s for.', [buff('roll', 1)]]),
    )]),
  boss('The Last Stroke of the Old Year', 'jy_clockworks',
    'The Lingering Year stands in front of the wheel. “Just one more night,” she says, and all three hundred and sixty-five pockets open at once, and out comes last year: every rainstorm, every heatwave, every long dark evening, all at once, all at you.',
    'jy_lingering', 4,
    'The Lingering Year will not go quietly!',
    ['The storm of days blows itself out. The Lingering Year sits down on the floor of the tower among the gears, suddenly very small and very tired. Behind her, Old Tolly’s hands slide past the stroke of one.', [gold(6)]],
    ['Last year’s weather throws you across the tower. But the wheel is turning, and the hands slide past one, and the Lingering Year, for all her strength, cannot stop them now. She sits down among the gears, very tired.', [dmg(2)]]),
  page('The First Morning', 'jy_dawn',
    'Old Tolly strikes one. Then, for the first time in a month, it strikes the hour it really is, and over the hills, slowly and gold, the sun comes up on January in Tickwell. Down in the square people are coming out of their doors, blinking, carrying coal and salt and bread to their neighbours. The Lingering Year is still sitting by the wheel, looking out of the window at the morning.',
    [
      choose('1. The old year',
        plain('Thank her for the year, and promise to remember it', 'You sit down beside her and tell her the best things you remember about last year, and she listens, pocket by pocket. When you’ve finished, she stands, buttons her coat, and kisses your forehead. “Thank you,” she says. Then she walks down the tower stairs and out of town, and the snow closes behind her, and she’s gone.', [virtue(2), heal(3)]),
        plain('Open the tower door and see her on her way', 'You hold the door and she goes out, very upright, into the new morning. At the bottom of the hill she turns and waves once. Then she’s gone, and in the doorway at your feet is one of her pockets, unpicked, with something in it for you.', [gold(8)]),
      ),
      lookBack('brave',
        ['You were braver this year', 'You climbed the tower for Jory, walked the fallen pine, and went up Old Tolly’s face in the wind. Every time it counted, you were braver. You write it in the almanac, and underline it again.', [gold(3), virtue(1)]],
        ['You tried to be braver', 'Not every time, but more than last year. That counts. You write it in the almanac: try again tomorrow.']),
      lookBack('kind',
        ['You were kinder this year', 'Mab’s grandchildren, Dimity in her hall, old Silas on his bench. Every time it counted, you were kind. You write it in the almanac, and underline it again.', [gold(3), virtue(1)]],
        ['You tried to be kinder', 'Not every time, but you noticed when it mattered. That counts. You write it in the almanac: try again tomorrow.']),
      lookBack('wise',
        ['You were wiser this year', 'The old wassail tune, the housekeeper’s ledger, the order of the months. Every time it counted, you looked first. You write it in the almanac, and underline it again.', [gold(3), virtue(1)]],
        ['You tried to be wiser', 'Not every time, but you’re learning to look before you leap. That counts. You write it in the almanac: try again tomorrow.']),
    ],
    { note: 'The last page. Happy new year.' }),
]

/** Give each draft its January date: one page per day, January 1–31. */
export function dateJanuary(drafts: Draft[]): Day[] {
  if (drafts.length !== 31) throw new Error(`The Stopped Year needs 31 pages, got ${drafts.length}`)
  return drafts.map((d, i) => {
    const { wk: _wk, ...rest } = d
    void _wk
    return { ...rest, id: `jy-${i + 1}`, month: 1, day: i + 1 }
  })
}

export const DAYS: Day[] = withOpenings(dateJanuary(DRAFTS), OPENINGS)
