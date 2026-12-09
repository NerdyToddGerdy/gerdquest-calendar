// The Bottled Wind: thirty-one pages, one a day from March 1 to 31. No weekend
// pages. Bosses on the 7th, 14th, 20th (the equinox) and 30th; rests on the
// 6th, 13th and 19th, the day before each of the first three, and on the 27th,
// with two quiet pages before the giant (January's shape); level-ups on 13 and
// 19. The 31st is the first-kite festival: an epilogue with no fight.
//
// In like a lion, out like a lamb: pages 1–20 are blustery and perilous, and
// after the equinox the days are longer than the nights and the text is calmer.
//
// The seven jars: on its page each jar can be uncorked gently (a check), smashed
// (no roll, a knock for your trouble) or left corked. Either opening frees the
// wind and sets `mw_wind_<wind>`. The Bluster Jar (page 16) opens itself, as a
// fight: the squall gets out either way, and winning only decides its mood. The jars come in pairs, chained like
// February's letters (`deliver()` in thaw/days): the second of a pair comes in
// two versions (`requires` on the first wind, `hideLocked` so only the one that
// applies shows), and sets `mw_pair<n>_all` only if both were freed. The Kite
// Jar stands alone. Page 30 reads the pairs before the giant's fight, and page
// 31 reads them again for the festival. Leaving a jar corked is never a failure:
// it is on Hobb's shelf on page 30, and if you talk him into opening it there,
// it counts as freed.
//
// Lucky Buttons (the `reroll` item kind, carry three): you start with one, and
// the Pennylucks pay another on pages 4, 10, 18 and 24.
import type { Day, Effect, Option, Step } from '../../../../engine/types'
import { withOpenings } from '../../../openings'
import { OPENINGS } from './openings'
import { boss, buff, check, check3, dateMonth, dmg, type Draft, fight, gold, haven, heal, item, page, plain, task, travel, virtue } from '../../../authoring'

const SHOP_HALL = [
  { id: 'mw_bun', price: 6 },
  { id: 'mw_gingersnap', price: 4 },
  { id: 'mw_button', price: 5 },
  { id: 'ration', price: 2 },
  { id: 'mw_oilskin', price: 14 },
  { id: 'mw_cap', price: 12 },
]
const SHOP_LOCK = [
  { id: 'mw_bun', price: 6 },
  { id: 'mw_string', price: 5 },
  { id: 'mw_top', price: 5 },
  { id: 'mw_button', price: 5 },
  { id: 'mw_wellingtons', price: 16 },
  { id: 'mw_gloves', price: 15 },
]
const SHOP_GLASS = [
  { id: 'mw_bun', price: 6 },
  { id: 'mw_gingersnap', price: 4 },
  { id: 'mw_string', price: 5 },
  { id: 'mw_top', price: 5 },
  { id: 'mw_barometer', price: 3 },
  { id: 'mw_button', price: 5 },
  { id: 'mw_gloves', price: 15 },
]
const SHOP_KNOLL = [
  { id: 'mw_bun', price: 6 },
  { id: 'mw_gingersnap', price: 4 },
  { id: 'mw_string', price: 5 },
  { id: 'mw_top', price: 5 },
  { id: 'mw_button', price: 5 },
  { id: 'ration', price: 2 },
]

// ---------- the seven jars ----------
export type Pair = 1 | 2 | 3

/** The flag set when a wind was let out of its jar (gently, smashed, or by winning the Bluster Jar's fight). */
export const windFlag = (wind: string) => `mw_wind_${wind}`

/** The flag set when both winds of a pair were freed. */
export const pairFlag = (p: Pair) => `mw_pair${p}_all`

/** The seven winds, in the order their pages come: three pairs, then the Kite Jar alone. */
export const WINDS = ['sowing', 'mill', 'gull', 'barge', 'bluster', 'blossom', 'kite'] as const

const flagged = (o: Option, ids: string[]): Option => {
  const fx: Effect[] = ids.map((id) => ({ type: 'flag', id }))
  return o.bands ? { ...o, bands: o.bands.map((b) => ({ ...b, effects: [...(b.effects ?? []), ...fx] })) } : { ...o, effects: [...(o.effects ?? []), ...fx] }
}

/**
 * The ways to open the second jar of pair `p`. Opening either way frees the
 * wind; the pair's flag is set only if the first wind of the pair is free too,
 * so each way comes in two versions that read the same.
 */
function secondOfPair(p: Pair, first: string, wind: string, ...ways: Option[]): Option[] {
  const mine = windFlag(wind)
  return [
    ...ways.map((o) => ({ ...flagged(o, [mine, pairFlag(p)]), requires: windFlag(first), hideLocked: true })),
    ...ways.map((o) => ({ ...flagged(o, [mine]), requires: `!${windFlag(first)}`, hideLocked: true })),
  ]
}

/** The ways to open a jar that is first of its pair, or alone. */
const openJar = (wind: string, ...ways: Option[]): Option[] => ways.map((o) => flagged(o, [windFlag(wind)]))

/** A step where you pick one option; labels aren't lettered here. */
const choose = (title: string | undefined, ...options: (Option | Option[])[]): Step => ({ title, options: options.flat() })

/** Leaving a jar corked: never a failure. */
const corked = (text: string) => plain('Leave it corked for now', text)

/** A pair's block on the last pages: one scene if both of its winds are free, another if not. */
function pairBlock(flag: string, title: string, all: [string, string, Effect[]?], some: Option): Step {
  return {
    title,
    options: [
      { label: all[0], result: all[1], effects: all[2], requires: flag, hideLocked: true },
      { ...some, requires: `!${flag}`, hideLocked: true },
    ],
  }
}

/** A Pennyluck pays its rent: one Lucky Button (you can carry three). */
const button = item('mw_button')

export const DRAFTS: Draft[] = [
  // ---- Week one: Tetherby in a dead calm (in like a lion) ----
  page('The Spool Hall', 'mw_town',
    'On the first morning of March the Kitewrights’ Guild of Tetherby meets in the Spool Hall, as it has every spring for three hundred years, to choose who will fly the first kite of the year. This year the windows are open and nothing is coming in. Out on Long Meadow the kites hang from their strings like washing. The windmill on the hill has not turned in weeks. Mistress Ada Tarrow, master of the Guild, bangs her stick on the floor until the hall is quiet. “No wind, no kites. No kites, no festival. No festival,” she says, “and I am going to be very upset.” Then she points her stick at you.',
    [
      task('1. Be named', plain('Step up and take the wind-caller’s ribbon', 'The ribbon is red and white and older than the hall. Ada ties it round your arm herself, too tight. “The wind-caller calls the wind,” she says. “So call it.” Everyone looks at the open windows. Nothing happens, at great length.')),
      task('2. Something rolls down the hill', plain('Go out and see what has rolled down from Stillwater Knoll', 'In the lane outside sits a glass jar as tall as a child, with a cork the size of a cheese. On its side, in large careful letters, a label: “NORTH-EASTERLY. NASTY. DO NOT OPEN.” It is empty and cracked. Up on the Knoll, a very large shape is hurrying away.')),
      choose('3. Set out',
        check('Read the label again, carefully, and the cracked glass', 'int', ['lore'], 'It is a label. It says nasty. You feel you knew that.', ['The handwriting is enormous and very neat. The crack is new, and whatever was in it is out, and somewhere. You make a note, and Ada gives you a stern nod and a coin.', [gold(2), buff('roll', 1)]]),
        check('Ask the old kite-makers what they remember of a giant on the Knoll', 'cha', ['social'], 'Everybody remembers something different, loudly, all at once.', ['“Hobb,” says the oldest of them. “Shy lad. Hated storms. Lost his roof in one, years back, and never got over it.” She presses a twist of toffee into your hand.', [heal(1), gold(1)]]),
      ),
    ]),
  fight('Draught Imps in the Ropewalk', 'mw_town',
    'The Ropewalk is a long shed where Tetherby twists its kite-string, and with no wind blowing through it, something else has moved in. Small, sly chills are squeezing under the door and up the sleeves of the rope-makers. Draught Imps: with no wind to ride, they have been getting into everything, and two of them have found your collar.',
    ['mw_draughtimp', 'mw_draughtimp'], 2,
    'Draught Imps! Button up!',
    ['The last imp squeaks and whisks itself out through a knothole. The rope-makers give you a cheer and a coil of good string.', [gold(3)]],
    ['They get down your back and up your trouser-legs, and you are shivering when they finally give up and leave. The rope-makers bring you a blanket.', [dmg(1)]]),
  page('The Sowing Jar', 'mw_meadow',
    'At the top of Long Meadow, half sunk in the furrows, lies a jar as big as a water-butt. The label says “SOUTH-WESTERLY. WARM. SMELLS OF EARTH.” Around it stand the sowers of Tetherby with full seed-bags and nothing to do, because the town has always sown by the wind, and there isn’t one. The cork is stuck fast. Inside, something warm is pressing against the glass like a cat at a window.',
    [choose('Choose one',
      ...openJar('sowing',
        check('Ease the cork out a little at a time, and talk to it', 'str', ['physical'], ['The cork comes out all at once with a bang and the south-westerly bowls you over on its way past. It is not cross, only in a hurry.', [dmg(1)]], ['The cork sighs out and a warm wind rolls down Long Meadow, smelling of earth and rain. The sowers whoop and throw their seed into it, and it carries every grain exactly where it should go.', [gold(3), virtue(1)]]),
        plain('Smash it with a stone and stand back', 'The glass bursts and the wind goes out of it in a hot rush that takes your hat and a fair amount of skin with it. The seed scatters anyway.', [dmg(1)]),
      ),
      corked('The jar stays where it is, warm and patient. The sowers sigh and go home for lunch.'),
    )]),
  page('The First Pennyluck', 'mw_town',
    'You wake up to find that something has moved into your top buttonhole in the night. It is about the size of your thumb, wearing a waistcoat made from a sweet-wrapper, and it is counting your buttons. “Pennyluck,” it says, when it notices you looking. “Lodger. I pay rent in luck.” It wants one small thing done first: its cousin has got stuck in the town well, and it would rather not go down there itself.',
    [choose('Choose one',
      check('Lower a bucket on the rope and coax the cousin out', 'dex', ['physical'], ['The bucket comes up full of well-water and one very wet, very offended sprite. It pays anyway, because it is the law.', [button, dmg(1)]], ['The cousin climbs into the bucket, rides it up like a lord, and shakes your finger. Your lodger pays you two weeks in advance, in brass.', [button, gold(2)]]),
      check('Find out what a Pennyluck’s cousin is likely to be doing down a well', 'wis', ['perception'], ['It is looking for a dropped button and will not come up without it. You find the button. It takes most of the morning.', [button]], ['A dropped button, of course, and you spotted it from the top. You fish it out with a bent pin, and the two of them argue about whose it is all the way home.', [button, heal(1)]]),
    )]),
  page('The Mill Jar', 'mw_mill',
    'Whirling Mill stands on the shoulder of the hill with its sails stopped like a clock at twenty past four. Oswin Pell, the miller, is sitting on his doorstep, talking to them. “Come on,” he is saying. “Just a little turn. For me.” Beside him, wedged into the doorway, is a jar marked “STEADY. STUBBORN. GOOD FOR MILLS.” Oswin has not opened it, because he is afraid of what it might be. Also because it is very heavy.',
    [choose('Choose one',
      ...secondOfPair(1, 'sowing', 'mill',
        check('Roll it up the hill to the sails, and uncork it into them', 'str', ['physical'], ['It gets away from you twice on the way up, and the second time it gets away over your foot. But you get it there, and the cork comes out, and the sails jerk round.', [dmg(1)]], ['You set the jar under the sails and ease the cork free. A steady, stubborn breeze climbs out and leans on the sails like an old friend on a gate, and they turn, creaking, and keep turning. Oswin is crying. There will be bread again.', [gold(4), virtue(1), heal(1)]]),
        plain('Knock the cork out with Oswin’s mallet', 'The cork flies off over the hedge and the breeze comes out sideways, offended, and knocks you down the step. Then it finds the sails, and they turn.', [dmg(1)]),
      ),
      corked('You leave the jar in the doorway. Oswin pats it, and goes back to talking to his sails.'),
    )]),
  haven('The Spool Hall at Dusk', 'mw_town',
    'At dusk the Guild lights the lamps in the Spool Hall, and the kite-makers sit at the long tables mending kites nobody can fly yet. Ada Tarrow puts a hot cross bun in front of you and stands over you until you eat it. Outside, up on the mill, something metal is creaking: a long, rusty, angry creak, like a gate that has decided to hold a grudge.',
    { shop: SHOP_HALL, icons: [{ kind: 'pickpocket', x: 30, y: 64 }], note: 'Rest and resupply.' }),
  boss('The Rusted Weathercock', 'mw_mill',
    'At first light the iron rooster from the top of Whirling Mill climbs down the sails, one rusty clank at a time. With no wind to turn him he stuck pointing north, and sulked, and rusted, and has decided it is somebody’s fault. He is the size of a pony and his comb is sharpened. He stops in the mill yard, swings round to face you with a terrible grinding, and crows. It sounds like a wheelbarrow.',
    'mw_weathercock', 3,
    'The Rusted Weathercock lowers his comb!',
    ['With a last great clank the weathercock seizes up mid-peck and stands there, stuck, pointing at you. Then, very slowly, as a breath of air comes round the mill, he swings to point south-west instead, and looks almost pleased. A tail-feather of iron has come loose at your feet.', [gold(5), item('mw_bun')]],
    ['His beak knocks you clean across the yard and into the duck-pond. But the effort has seized him solid, and he stands there, stuck, glaring, while an iron tail-feather drops off and rolls to the water’s edge.', [dmg(2)]]),

  // ---- Week two: Gull Reach and the downs ----
  page('Down to Gull Reach', 'mw_river',
    'The road from Tetherby runs down to the river through hedges that have not stirred in a month. Gull Reach is the town’s wharf, where the barges come up from the estuary with salt and coal and go down again with kites. This week they have not gone anywhere. Their sails hang like wet sheets, and the gulls have all gone, and the whole wharf smells of standing water.',
    [task('Travel', check3('Walk down to the river through the still, warm lanes', 'con', ['travel'], ['The lanes are hot and close and full of midges, and you are bitten all over by the time you get to the water.', [travel(1), dmg(1)]], ['A long, quiet walk between the hedges, and no harm in it.', [travel(1)]], ['A carter going the same way gives you a lift on the back of his cart and half his pie. “Not a breath,” he says. “Not one. Unnatural.”', [travel(1), heal(2)]]))]),
  page('The Gull Jar', 'mw_river',
    'At the end of the wharf, among the lobster-pots, the bargemen have found a jar marked “OFF THE ESTUARY. SALTY. GULLS LIKE IT.” They have been arguing about it for three days. Half of them want it open and half of them think it might be a trick, and the one who wants to throw it in the river has been outvoted, narrowly.',
    [choose('Choose one',
      ...openJar('gull',
        check('Get them all to agree before you open it', 'cha', ['social'], ['They agree, eventually, at the tops of their voices, and you uncork it in the middle of a shouting match. The salt wind comes out and slaps everyone, impartially.', [dmg(1)]], ['You get them all to shake hands on it, and the youngest gets to pull the cork. A cold salt wind comes up the river, and with it, from nowhere, a hundred gulls, wheeling and yelling. The bargemen cheer. One of them buys you a drink.', [gold(4), virtue(1)]]),
        plain('Tip it off the wharf and let the river break it', 'It bobs, rolls, and bursts on the piles in a cloud of salt spray that soaks the wharf and everybody on it. The gulls come back anyway, laughing at you.', [dmg(1)]),
      ),
      corked('You put it back among the lobster-pots. The bargemen go back to arguing.'),
    )]),
  page('A Pennyluck’s Errand', 'mw_river',
    'Your lodger has made friends. There are four Pennylucks on the wharf now, all in buttonholes, all with opinions, and one of them has lost its hat: a thimble with a feather in it. It was blown off in the last real wind, back in October, and it is somewhere on the barges. The Pennylucks will pay for its safe return.',
    [choose('Choose one',
      check('Search the barges, every deck and hold', 'wis', ['perception'], ['You search every barge but the last, and of course it is on the last one, under a sleeping dog. The Pennylucks pay you, but they count it out slowly.', [button, dmg(1)]], ['You spot the feather sticking out of a coil of rope on the third barge. The Pennyluck puts its hat on, takes it off to bow to you, and puts it back on.', [button, gold(2)]]),
      check('Ask the bargemen if anyone has seen a thimble', 'cha', ['social'], ['Nobody has, and they all want to know why you are asking, and you have to explain about the Pennylucks, twice.', [button]], ['A bargewoman fishes it out of her pocket at once. “Thought it was a very small hat,” she says. The Pennylucks pay you double, then argue about whether double is fair.', [button, heal(1)]]),
    )]),
  fight('The Rook Gang', 'mw_river',
    'The biggest barge on Gull Reach has been taken over by rooks. With no wind to sail on, the bargemen went home to wait, and the rooks moved in, and now they are selling the cargo back to anyone who comes near, at a very poor rate. Two of them hop down onto the wharf in front of you with their heads on one side. One of them is wearing a bargeman’s cap.',
    ['mw_rook', 'mw_rook'], 2,
    'The Reach Rooks! Mind your pockets!',
    ['The last rook flaps off over the water with a rude remark. The cargo is untouched, mostly, and the bargemen give you a share of the coal-money.', [gold(3)]],
    ['They peck you smartly about the ears and leave with your lunch. But they leave, and the barge is clear.', [dmg(1)]]),
  page('The Barge Jar', 'mw_river',
    'Wedged in the lock gates at the top of Gull Reach is the biggest jar yet, as long as a rowing-boat, marked “FOLLOWING WIND. LONG. LAZY. GOOD FOR BARGES.” The lock-keeper, a gloomy man called Ebb Hollins, says it has been there since autumn, keeping the gates from closing, and he has not liked to mention it to anyone in case it was important.',
    [choose('Choose one',
      ...secondOfPair(2, 'gull', 'barge',
        check('Work the lock until the jar floats, then pull the cork from a boat', 'dex', ['physical'], ['The jar floats, rolls, and the boat goes over. You come up spluttering under the lock gate with the cork in your hand, and the wind blows over you, long and lazy.', [dmg(1)]], ['The jar rises with the water, you lean out of the boat and draw the cork, and a long, lazy, following wind comes out yawning. Every sail on Gull Reach fills at once. The barges begin to move down the river in a line, and Ebb Hollins says, “Well,” which is a great deal, for him.', [gold(4), virtue(1), heal(1)]]),
        plain('Lever the gates shut on it until it cracks', 'It cracks like the ice on a pond and the wind comes out of it all at once, flinging you into the lock. It is a following wind: it follows you round the wharf for an hour.', [dmg(1)]),
      ),
      corked('You leave the jar where it is. Ebb Hollins looks relieved, as though it was a friend.'),
    )]),
  haven('The Lock-Keeper’s Cottage', 'mw_river',
    'Ebb Hollins lives in a cottage on the lock with a kettle, a cat and a whole wall of tide-tables, and he lets you have the bed by the stove without being asked. In the night you hear something on the downs above the river: a long, wild howl that rises and falls like wind in a chimney, except that there is no wind.',
    { shop: SHOP_LOCK, level: 'Gull Reach behind you, the downs ahead. The barges are moving, or nearly, and you are a stronger wind-caller than the one who left Tetherby. You write it down.', note: 'Rest, level up, and resupply.' }),
  boss('The Gust-Hound', 'mw_downs',
    'On the chalk downs above the river, the great white horse cut into the hillside has a visitor. A wind got out of a cracked jar alone last autumn, and with no other winds to run with, it ran wild. It is shaped like a great grey dog, all ribs and howl, and where it runs the grass flattens and the sheep lie down. It sees you on the Chalk Horse’s back, puts its head down, and comes across the hill like weather.',
    'mw_gusthound', 3,
    'The Gust-Hound howls down the hill!',
    ['It runs itself out at last against the Chalk Horse’s flank and lies there, panting, a dog-shaped breeze with nowhere to go. When you hold out your hand it sniffs, sighs, and goes up into the sky in a long, slow, contented gust. In the flattened grass lies a scrap of old jar-label: “NORTH-EASTERLY. NASTY.”', [gold(5), item('mw_bun')]],
    ['It knocks you flat and rolls you halfway down the hill. But it is tired too, and when you stagger up it is lying in the grass on the Chalk Horse’s eye, panting, and lets you pass.', [dmg(2)]]),

  // ---- Week three: Ninefold Wood and the Weatherglass House ----
  page('Ninefold Wood', 'mw_wood',
    'Ninefold Wood is a beech wood on the far side of the downs, and it is the only place for miles where anything is moving. Little breezes have got trapped in the hollows of the old trees, left over from last autumn, and they swirl round and round in the dead leaves, going nowhere. One of them tugs at your sleeve as you pass, like a child asking the way.',
    [task('Travel', check3('Follow the trapped breezes through the wood', 'wis', ['travel'], ['The breezes lead you round in circles, and in the end you only find your way out by following a badger.', [travel(1), dmg(1)]], ['The breezes lead you through the wood, one hollow to the next, and you come out on the far side by the shortest path.', [travel(1)]], ['You set a breeze free from every hollow you pass, and by the end of the wood you are walking in a small, warm, grateful wind that brushes the dust off your coat.', [travel(1), heal(2)]]))]),
  fight('The Bluster Jar', 'mw_wood',
    'In the middle of the wood, in a clearing of broken branches, a jar is shaking on a tree-stump. Its label says “SQUALL. BAD-TEMPERED. DO NOT UNDER ANY CIRCUMSTANCES.” Under the label, smaller, “SORRY.” As you step into the clearing the cork shoots out like a cannon, and two furious knots of weather burst out of the jar, take one look at you, and decide you will do.',
    ['mw_squall', 'mw_squall'], 2,
    'Bluster Squalls! Hold on to your hat!',
    ['The second squall blows itself out against a beech-trunk and the two of them sit in the leaves, small and panting, and then go up through the branches together, grumbling. The weathercocks on every roof for miles spin round at once. Later, a breeze comes back through the clearing, rather sheepishly, and tidies the leaves.', [gold(3), { type: 'flag', id: windFlag('bluster') }]],
    ['They throw you into a holly bush and go on blustering round the clearing until they have worn themselves out. Then they go off over the trees, still grumbling, and all the weathercocks for miles spin round at once, crossly.', [dmg(1), { type: 'flag', id: windFlag('bluster') }]]),
  fight('The Weatherglass House', 'mw_glass',
    'On a bare hill beyond the wood stands the Weatherglass House, an old round observatory full of instruments for measuring the weather. Nobody has looked after it for fifty years. Every weathervane on its roof has worked itself loose, and the copper wasps from the vanes are humming about the dome, pointing angrily at whatever they are about to sting.',
    ['mw_wasp', 'mw_wasp'], 2,
    'Weathervane Wasps! They point, then they sting!',
    ['The last wasp clatters to the floor, and you put it back on its vane, where it swings round to point due south and goes quiet. Inside, the instruments are dusty but whole.', [gold(3)]],
    ['They sting you on both hands and one ear, and then lose interest and go back to pointing at the sky. You are not sure what they think is up there.', [dmg(1)]]),
  page('A Pennyluck’s Riddle', 'mw_glass',
    'In the Weatherglass House the instruments tell you things: the barometer is low and stuck there, the wind-gauge has not moved since October, and a great brass logbook on the desk records, in very large careful handwriting, the date and direction of every wind on the hills. The last page lists them all, with a tick beside each. Your Pennylucks are sitting on the logbook, swinging their feet. One of them has a riddle, and pays in luck for the right answer.',
    [choose('Choose one',
      check('“What runs all day and never walks, and never stops to rest?” Answer it', 'int', ['lore'], ['You say “a river”, which is wrong, apparently: it was the wind. The Pennyluck pays anyway, but makes a face.', [button]], ['“The wind,” you say, “except this year.” The Pennylucks applaud, tiny and loud, and the one with the riddle pays you, and then bites the button to show it is real.', [button, gold(2)]]),
      check('Read the logbook instead, and find out who wrote it', 'wis', ['lore'], ['The writing is huge and careful and tells you every wind he bottled, but nothing about why. The Pennylucks pay you to stop reading aloud.', [button]], ['On the inside cover, in a child’s enormous hand: “H. CRAMWELL. AGE 9. THE NIGHT THE ROOF CAME OFF.” Under it, a drawing of a little house, with arrows for the wind, all pointing at it. You sit for a long moment. The Pennylucks pay you very quietly.', [button, virtue(1), buff('roll', 1)]]),
    )]),
  haven('The Weatherglass House at Night', 'mw_glass',
    'You sleep in the observatory with the dome open and the sky going round above you. It is the night before the equinox, when the day and the dark are even, and the instruments know it: the hands on every dial are trembling. Near midnight a long grey shape stalks past the window on legs like stilts, and stands in the pond below the hill, and does not move at all.',
    { shop: SHOP_GLASS, level: 'The wood, the wind-gauge and the giant’s old logbook. You know what you are walking towards now, and you are stronger for it. You write it down.', note: 'Rest, level up, and resupply.' }),
  boss('The Long-Night Heron', 'mw_downs',
    'At dusk on the night the day and the dark are even, a grey heron of the evening stands in the shallows at the foot of the downs. She is as tall as a gatepost, with a beak like a long knife, and she fishes in the dark. All winter the nights have been long and she has eaten well, and she would like it to stay that way. As the sun goes down behind you she lifts one foot out of the water, very slowly, and turns her yellow eye on you.',
    'mw_heron', 3,
    'The Long-Night Heron strikes!',
    ['She folds her wings at last and steps back into the reeds. “Even, then,” she says, in a voice like water over stones. “Tomorrow the day is longer.” And she lifts into the dusk and is gone, leaving one soft grey plume on the bank, and behind you, for the first time in weeks, the light lingers.', [gold(6), item('mw_bun')]],
    ['Her beak knocks you into the pond. But the sun has gone down on an even night, and she cannot keep it, and she knows it: she stands for a moment, then lifts away into the dark, and a grey plume floats down beside you.', [dmg(2)]]),

  // ---- Week four: out like a lamb ----
  page('Out Like a Lamb', 'mw_orchard',
    'You wake to a morning that is lighter than the night before, and softer, and longer. The road back towards Tetherby goes down through the orchards, where the apple trees are standing in their buds, waiting. Lambs are lying in the grass under them. A blackbird is singing. It is the first quiet day in three weeks, and you can feel the month turning its face towards the sun.',
    [task('Travel', check3('Wander down through the orchards', 'con', ['travel'], ['You sit down under a tree for a moment and fall asleep, and wake with a lamb asleep on your feet and the morning half gone.', [travel(1)]], ['A long, easy walk in the sun, and no harm in it at all.', [travel(1), heal(1)]], ['An old woman pruning the apple trees gives you a cup of cider and a lecture on grafting, and you come away refreshed and knowing a great deal about apples.', [travel(1), heal(2)]]))]),
  page('The Blossom Jar', 'mw_orchard',
    'Hanging from the oldest apple tree in the orchard, by a loop of string round its neck, is a small jar with a pink label: “SOFT. CARRIES PETALS. FOR ORCHARDS.” It is the gentlest-looking thing the giant bottled, and someone has tied a ribbon round it. The orchard-keepers are standing round underneath, not quite daring to touch it.',
    [choose('Choose one',
      ...secondOfPair(3, 'bluster', 'blossom',
        check('Climb up and uncork it in the top of the tree', 'dex', ['physical'], ['A branch breaks under you on the way up. But you get there, and the cork comes out, and a soft wind slips past you into the orchard, and you only fall the last bit.', [dmg(1)]], ['You climb to the top and draw the cork, and a soft wind slips out, and the whole orchard breathes in. The buds open all at once, all down the hill, pink and white, and the air fills with petals. The orchard-keepers stand under it like people in a snowfall, laughing.', [gold(3), virtue(1), heal(2)]]),
        plain('Cut it down and let it break on the grass', 'It breaks softly, and the wind comes out softly, and even so a branch whips back and catches you. The orchard blossoms anyway.', [dmg(1)]),
      ),
      corked('You leave it hanging in the tree. The orchard-keepers pat your arm, and say there is no hurry.'),
    )]),
  fight('The Kite Ghosts', 'mw_orchard',
    'Above the orchard, two old kites are flying all by themselves. They were lost years ago, at festivals long gone, and have learned to fly without anyone holding the string. They are mostly lonely and a little bit pointy, and when they see you coming they dive at you like swallows, trailing their frayed tails.',
    ['mw_kiteghost', 'mw_kiteghost'], 2,
    'Kite Ghosts! They swoop!',
    ['The last kite tangles itself in an apple tree and hangs there, flapping gently. You untangle them both and tie their strings to a branch, and they seem happier, flying on a line again. In the grass below is a tin of somebody’s old kite-glue.', [gold(3)]],
    ['They cut you about with their spars and tails until you are scratched all over, then flutter off over the hill. One of them comes back to have another look at you, and goes.', [dmg(1)]]),
  page('A Pennyluck’s Last Favour', 'mw_meadow',
    'Your Pennyluck is packing. It has a tiny case made out of a walnut shell, and it is putting into it the buttons it has been saving. “Spring,” it says. “We go up into the hills when the cuckoo comes.” Before it goes it wants one last thing: to see Long Meadow from the top of a kite-pole. Nobody has climbed a kite-pole in years.',
    [choose('Choose one',
      check('Climb the kite-pole with the Pennyluck on your shoulder', 'str', ['physical'], ['You get halfway up and slide all the way down again, twice, and the Pennyluck laughs so much it has to sit down. It pays you anyway.', [button, dmg(1)]], ['You get to the top, and the whole of Tetherby is spread out below you, roofs and fields and the river and the Knoll. The Pennyluck sits on your hand and looks at it for a long time. Then it gives you its very best button.', [button, gold(2), virtue(1)]]),
      check('Sit with it on the gate instead and tell it everything you can see', 'cha', ['social'], ['You describe it badly. The Pennyluck corrects you on every point, and is delighted. It pays you anyway.', [button]], ['You tell it the whole meadow, field by field, and it listens with its eyes shut. When you are done it shakes your finger with both hands, and pays you, and is gone into the grass before you can say goodbye.', [button, heal(2)]]),
    )]),
  page('The Kite Jar', 'mw_meadow',
    'Up at the very top of Long Meadow, where the festival is always flown, the last jar has been set down neatly in the grass, as if it were left on purpose. The label is in the same careful handwriting, but this one is not a warning: “LIFTING WIND. FOR KITES. I KEPT THIS ONE BEST.” Ada Tarrow has come up the hill with half the Guild behind her. Nobody says anything at all.',
    [choose('Choose one',
      ...openJar('kite',
        check('Hold up a kite in one hand and draw the cork with the other', 'dex', ['physical'], ['The kite goes up, and so do you, for a moment, and then you come down again rather hard on the grass. The kite stays up. Everyone cheers anyway.', [dmg(1)]], ['A lifting wind climbs out of the jar like a bird out of a hand, and your kite goes up on it, straight up, and stays up, high over Tetherby, with its tail streaming. Ada puts a hand on your shoulder and does not say a word, which you have never seen her do before.', [gold(4), virtue(2), heal(1)]]),
        plain('Tip it over and kick the cork out', 'The wind comes out sideways and bowls half the Guild over. Then it finds the sky, and lifts, and every kite on Long Meadow tugs at its string at once.', [dmg(1)]),
      ),
      corked('You leave the last jar standing in the grass. “You’ll know when,” says Ada, and goes back down the hill.'),
    )]),
  page('The Farm Below the Knoll', 'mw_downs',
    'At the foot of Stillwater Knoll there is a farm where the giant used to buy his milk, years ago. The farmer’s wife is hanging out washing that will not dry, and she looks up at the Knoll a great deal while she does it. “He was a big, shy lad,” she says, when you ask. “Frightened of thunder. Brought me flowers.” She pegs out a sheet. “He went quiet after his roof came off. Went into his cellar and never came out.”',
    [choose('Choose one',
      check('Help with the washing, and ask her what he was like', 'cha', ['social'], ['You drop two sheets in the mud and she sends you away to sit on the wall, kindly, where you are less trouble.', [heal(1)]], ['You hang out the whole basket between you, and she tells you all about him: how he cried when the swallows left, how he carried her cow home once when it got stuck. “He’s not wicked,” she says. “He’s just been frightened for a very long time.”', [gold(2), virtue(1), heal(1)]]),
      check('Walk round the foot of the Knoll and find his door', 'wis', ['perception'], ['You go all the way round twice and find nothing but sheep. The farmer’s wife points it out to you from the gate, without a word.', [dmg(1)]], ['Behind a curtain of ivy there is a round green door twice your height, with a knocker shaped like a cork and a very tidy doormat. It is not locked. You come back for supper and say nothing yet.', [gold(2), buff('roll', 1)]]),
    )]),
  haven('The Hay-Loft', 'mw_downs',
    'The farmer’s wife gives you supper and the hay-loft, and you lie awake listening to the Knoll. In the small hours you hear it: from deep under the hill, very faint, the sound of a great many jars being moved very carefully from one shelf to another, the way somebody tidies when they cannot sleep. In the morning the round green door in the side of the Knoll is open.',
    { shop: SHOP_KNOLL, note: 'Rest and resupply.' }),
  page('Hobb’s Cellar', 'mw_cellar',
    'The cellar under Stillwater Knoll goes down and down, and every wall of it is shelves, and every shelf is jars. Empty jars, labelled jars, jars with nothing in them but a sigh. They are dusted. The floor is swept. Halfway down, the stair is heaped with old corks, and in the corks something clicks: Cork Mites, beetles the size of your fist, who gnaw corks and guard corks and do not care to share them. Below, something very large is moving very quietly, the way a big person moves when they are trying not to be heard.',
    [choose('Choose one',
      check('Read the labels on the way down, and step round the corks with care', 'int', ['lore'], ['There are so many labels you lose your place, and step in the corks, and the mites nip your ankles all the way to the bottom.', [dmg(1)]], ['Every wind on the hills, labelled and dated, back to the year his roof came off. And at the end of each shelf, smaller: “SORRY.” You step round the corks without waking a single mite, and go down the rest of the stairs more slowly.', [gold(2), buff('roll', 1)]]),
      check('Wipe your feet, and call down to let him know you are coming', 'cha', ['social'], ['Your voice echoes off a thousand jars, the mites boil out of the corks at you, and the moving below stops dead.', [dmg(1)]], ['“Hello?” you call. “I wiped my feet.” There is a long pause. Then a voice like a barrel rolling down a hill says, very politely, “Thank you. Mind the mites.” And the mites, hearing him, go quiet.', [heal(2), virtue(1)]]),
    )]),
  page('The Roof That Blew Away', 'mw_cellar',
    'At the bottom of the cellar is a room, and in the room is a house. It is a little house, a child’s house, built of planks inside the giant’s cellar where no wind can ever reach it, and it has a roof nailed on with a thousand nails. Sitting next to it with his knees up to his chin, too big for the room, is Hobb Cramwell. He has a jar in each hand and his eyes shut. “Please,” he says. “Please don’t let them out.”',
    [choose('Choose one',
      check('Sit down beside him and tell him about the winds you have met', 'wis', ['social'], ['You tell him about the squalls and the Gust-Hound, which is a mistake, and he holds his jars tighter.', [dmg(1)]], ['You tell him about the mill turning, the barges and the gulls, the orchard and the sowers. He listens with his eyes shut. “Gentle?” he says. “Some of them,” you say. “Most of them, if you let them.” He opens his eyes.', [heal(2), virtue(1), buff('roll', 1)]]),
      check('Look closely at the little house, and its roof', 'int', ['lore'], ['It is very well built. You do not know what that tells you.', [gold(1)]], ['The roof has a thousand nails and no chimney. The windows don’t open. There is nowhere for anything to come in, or go out. It is the loneliest house you have ever seen, and you know now what you will have to say to him.', [gold(2), buff('roll', 1)]]),
    )]),
  boss('Hobb Cramwell, the Jar-Giant', 'mw_cellar',
    'Hobb stands up. It takes a long time, and the jars on every shelf ring as his head touches the ceiling. He is enormous and nervous and very tidy, in a mended coat with a cork in every pocket, and he is shaking. “If they come out,” he says, “they’ll take the roof off. They always take the roof off.” He picks up the biggest jar in the cellar, the empty one, the one with your name on the label in his careful hand, and he comes towards you with the lid off.',
    'mw_hobb', 4,
    'Hobb Cramwell will not let go of his jars!',
    ['Hobb stops, and puts the jar down, and sits down beside it, and puts his face in his huge hands. Above him, very gently, a breeze comes in through the open cellar door, and goes round the little house, and goes out again, and the roof stays exactly where it is. Hobb watches it go. Then he takes one cork out of his pocket and holds it out to you: the last one. “Will you show me,” he says, “how you fly a kite?”', [gold(8), item('mw_lastcork')]],
    ['He knocks you flat among the jars. But as you lie there a breeze comes in through the open cellar door and goes round the little house, and the roof stays exactly where it is, and Hobb, watching it, puts the empty jar down. He gives you the last cork from his pocket and helps you up, very carefully, with two fingers.', [dmg(2), item('mw_lastcork')]],
  ),

  // ---- The 31st: the first-kite festival ----
  page('The First Kite of Spring', 'mw_festival',
    'On the last day of March the whole of Tetherby comes up Long Meadow with kites. There are box kites and bird kites and kites shaped like fish, and Ada Tarrow’s great red Guild kite, which takes four people to carry. The sky is blue and the wind is soft and steady and the lambs are in the next field. At the bottom of the meadow, too big for the gate and trying not to be noticed, stands a giant with a very small kite.',
    [],
    { note: 'The festival. There is no fight today.' }),
]

/** Talking Hobb round: the winds of a block still on his shelf come out, and count as freed. */
const freeAt = (...winds: string[]): Effect[] => winds.map((w) => ({ type: 'flag', id: windFlag(w) }))

// Before the giant's fight, the winds you freed come to help. Any left corked
// are on his shelf, and if you can talk him round they come out now (and count).
const BEFORE_HOBB: Step[] = [
  pairBlock(pairFlag(1), 'The sowing wind and the mill wind',
    ['The town’s winds come down the stairs', 'A warm wind smelling of earth and a steady, stubborn breeze come down the cellar stairs behind you, and stand at your shoulders like friends. You feel warmer, and steadier.', [heal(2)]],
    check('Ask Hobb to let out the town winds still on his shelf', 'cha', ['social'], 'He holds the jars to his chest and shakes his head. Not yet.', ['He looks at the jars for a long time. Then he hands them to you, and you draw the corks, and a warm breeze goes round the cellar once and settles at your shoulder.', [heal(1), ...freeAt('sowing', 'mill'), { type: 'flag', id: pairFlag(1) }]])),
  pairBlock(pairFlag(2), 'The gull wind and the barge wind',
    ['The river’s winds come up from the Reach', 'A cold salt wind and a long, lazy following one come in at the cellar door together, smelling of the river, and a gull comes with them and sits on a shelf. Hobb looks at it, astonished.', [heal(2)]],
    check('Ask Hobb to let out the river winds still on his shelf', 'cha', ['social'], 'He turns the jars to the wall, so he cannot see them.', ['He turns the jars over in his hands, and then hands them to you. A salt breeze comes out and goes round the cellar, and Hobb, despite himself, smiles.', [heal(1), ...freeAt('gull', 'barge'), { type: 'flag', id: pairFlag(2) }]])),
  pairBlock(pairFlag(3), 'The bluster wind and the blossom wind',
    ['The wild wind and the soft one come together', 'The squall from Ninefold Wood comes in, sheepish and on its best behaviour, with the orchard’s soft wind beside it carrying a few pink petals. It says sorry to Hobb, in a small gusty voice. Hobb does not know what to say.', [heal(2)]],
    check('Ask Hobb to let out the winds of the wood and the orchard still on his shelf', 'cha', ['social'], 'He clutches the jars and will not look at you.', ['He holds the jars out to you with both hands, and you uncork them together, and a petal floats out of it and lands on his sleeve.', [heal(1), ...freeAt('bluster', 'blossom'), { type: 'flag', id: pairFlag(3) }]])),
  {
    title: 'The kite wind',
    options: [
      { label: 'The lifting wind comes with you', result: 'The kite wind, the one he kept best, comes down the stairs last of all and lifts the ends of your ribbon. It makes you feel as light as a kite yourself.', effects: [buff('roll', 1)], requires: windFlag('kite'), hideLocked: true },
      { ...check('Ask Hobb about the jar he kept best', 'wis', ['social'], 'He says nothing at all, but he looks at it, on its own shelf at the top.', ['“I kept it best,” he says, “because I liked it best.” He lets you take it down, and the lifting wind comes out and stands beside you.', [buff('roll', 1), ...freeAt('kite')]]), requires: `!${windFlag('kite')}`, hideLocked: true },
    ],
  },
]

// The festival reads the winds again: one line for each pair that came home, and the Kite Jar.
const FESTIVAL: Step[] = [
  pairBlock(pairFlag(1), 'The town',
    ['The mill and the meadow', 'Whirling Mill is turning on the hill, and every loaf on the festival tables came from it, and Long Meadow is green from end to end where the seed went into the wind. Oswin Pell is flying a kite shaped like a loaf.', [gold(2)]],
    plain('The mill and the meadow', 'Somewhere on the hill a mill sail is creaking round, slowly, and the meadow is greening in patches. It is a start.')),
  pairBlock(pairFlag(2), 'The river',
    ['Gull Reach', 'Down on the river every barge is under sail, and the bargemen have come up for the festival with their sails dressed in flags, and the gulls are wheeling overhead and screaming with joy, or with gulls, which is the same thing.', [gold(2)]],
    plain('Gull Reach', 'A few barges are moving on the river, and a few gulls are back. Ebb Hollins has come up for the festival, and is not enjoying it, very much.')),
  pairBlock(pairFlag(3), 'The wood and the orchard',
    ['Petals and weathercocks', 'Every weathercock for miles is spinning, and the orchard wind is carrying petals over Long Meadow like confetti. The squall from Ninefold Wood is here too, very well behaved, pulling the youngest children’s kites up for them.', [gold(2)]],
    plain('Petals and weathercocks', 'A few petals blow across the meadow from the orchards. A weathercock, somewhere, creaks round, and stops.')),
  {
    title: 'The first kite',
    options: [
      { label: 'Fly the first kite', result: 'You hold up the Guild’s red kite and the lifting wind takes it, and it goes up over Tetherby, high and steady, and the whole town cheers, and then all the other kites go up after it. At the bottom of the meadow Hobb Cramwell lets out his little kite’s string, very carefully, and it goes up, and up, and he laughs out loud, and nothing at all blows his roof away.', effects: [virtue(2)], requires: windFlag('kite'), hideLocked: true },
      { label: 'Fly the first kite', result: 'At the bottom of the meadow, Hobb takes a jar out of his coat, looks at it for a long moment, and pulls the cork. The lifting wind climbs out, and you put the Guild’s red kite up into it, and it goes up over Tetherby, and every kite in the town goes after it, and Hobb’s little kite goes up last of all, and he laughs.', effects: [virtue(2)], requires: `!${windFlag('kite')}`, hideLocked: true },
    ],
  },
]

// The giant's page opens with the winds you freed (steps come before the fight); the festival is made of them.
const HOBB = DRAFTS[DRAFTS.length - 2]
HOBB.steps = [...BEFORE_HOBB, ...HOBB.steps]
const LAST = DRAFTS[DRAFTS.length - 1]
LAST.steps = [...FESTIVAL, ...LAST.steps]

export const DAYS: Day[] = withOpenings(dateMonth(DRAFTS, { prefix: 'mw', name: 'The Bottled Wind', month: 3, days: 31 }), OPENINGS)
