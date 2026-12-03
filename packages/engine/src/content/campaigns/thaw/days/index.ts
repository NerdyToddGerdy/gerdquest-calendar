// Letters Before the Thaw: twenty-eight pages, one a day from February 1 to
// 28, and a secret twenty-ninth page for February 29 that exists only in leap
// years (`season.leapDayPage`, see engine/campaign.ts `pageTotal`). No weekend
// pages. Bosses on the 7th, 14th, 21st and 28th; rests on the 6th, 13th, 20th
// and 27th, the day before each.
//
// Deliveries: the sack holds twelve letters, three a week. On its page each
// letter is delivered one of two ways (properly, or by leaving it with a
// neighbour), or carried on. Either delivery sets `lt_d_<letter>`. Within a
// week the deliveries chain like January's resolutions (`keep()` in
// newyear/days): the second and third come in two versions (`requires` on the
// flag so far, `hideLocked` so only the one that applies shows), and the third
// sets `lt_w<week>_all`. Page 28 and the leap page read those flags. Skipping a
// letter is never a failure; there is always another way through.
import type { Day, Effect, Option, Step } from '../../../../engine/types'
import { withOpenings } from '../../../openings'
import { OPENINGS } from './openings'
import { boss, buff, check, check3, dmg, fight, gold, haven, heal, item, page, plain, task, travel, virtue, type Draft } from '../../emberroad/days/build'

const SHOP_POST = [
  { id: 'lt_soup', price: 6 },
  { id: 'lt_honeycake', price: 4 },
  { id: 'ration', price: 2 },
  { id: 'lt_cloak', price: 14 },
  { id: 'lt_hat', price: 12 },
]
const SHOP_INN = [
  { id: 'lt_soup', price: 6 },
  { id: 'lt_seal', price: 5 },
  { id: 'lt_candle', price: 5 },
  { id: 'lt_spikes', price: 16 },
  { id: 'lt_cuffs', price: 15 },
]
const SHOP_LAST = [
  { id: 'lt_soup', price: 6 },
  { id: 'lt_honeycake', price: 4 },
  { id: 'lt_seal', price: 5 },
  { id: 'lt_candle', price: 5 },
  { id: 'ration', price: 2 },
  { id: 'lt_cuffs', price: 15 },
]

// ---------- deliveries ----------
export type Week = 1 | 2 | 3 | 4
export const WEEKS: Week[] = [1, 2, 3, 4]

/** The flag set when all three of a week's letters were delivered. */
export const weekFlag = (w: Week) => `lt_w${w}_all`

/** The flag set when one letter was delivered (either way). */
export const letterFlag = (id: string) => `lt_d_${id}`

/** The twelve letters, by week, in the order their pages come. */
export const LETTERS: Record<Week, string[]> = {
  1: ['baker', 'ferrier', 'miller'],
  2: ['friends', 'drawing', 'wrens'],
  3: ['mittens', 'enemy', 'keeper'],
  4: ['yourself', 'petition', 'undelivered'],
}

const flagged = (o: Option, ids: string[]): Option => {
  const fx: Effect[] = ids.map((id) => ({ type: 'flag', id }))
  return o.bands ? { ...o, bands: o.bands.map((b) => ({ ...b, effects: [...(b.effects ?? []), ...fx] })) } : { ...o, effects: [...(o.effects ?? []), ...fx] }
}

/**
 * The ways to deliver letter `n` (1–3) of week `w`. Delivering either way
 * counts. The first sets `lt_w<w>_1`; the second and third come in two
 * versions that read the same, one if every earlier letter of the week was
 * delivered and one if not, so `lt_w<w>_all` is only set if all three were.
 */
function deliver(w: Week, n: 1 | 2 | 3, letter: string, ...ways: Option[]): Option[] {
  const mine = letterFlag(letter)
  const next = n === 1 ? `lt_w${w}_1` : n === 2 ? `lt_w${w}_2` : weekFlag(w)
  if (n === 1) return ways.map((o) => flagged(o, [mine, next]))
  const before = `lt_w${w}_${n - 1}`
  return [
    ...ways.map((o) => ({ ...flagged(o, [mine, next]), requires: before, hideLocked: true })),
    ...ways.map((o) => ({ ...flagged(o, [mine]), requires: `!${before}`, hideLocked: true })),
  ]
}

/** A step where you pick one option; labels aren't lettered here. */
const choose = (title: string | undefined, ...options: (Option | Option[])[]): Step => ({ title, options: options.flat() })

/** A week's block on the last page: one scene if all three letters were delivered, another if not. */
function weekBlock(w: Week, title: string, all: [string, string, Effect[]], some: [string, string, Effect[]?]): Step {
  return {
    title,
    options: [
      { label: all[0], result: all[1], effects: all[2], requires: weekFlag(w), hideLocked: true },
      { label: some[0], result: some[1], effects: some[2], requires: `!${weekFlag(w)}`, hideLocked: true },
    ],
  }
}

export const DRAFTS: Draft[] = [
  // ---- Week one: the valley floor ----
  page('The Post-House at Pennywick', 'lt_postoffice',
    'Mistress Tilda Ambry has run the Pennywick Post-House for forty winters and has never lost a letter. This morning she is standing behind her counter with her hands flat on it, looking at a sack. “On the last night of this month the Closing comes,” she says. “A frost so hard Sallow Pass seals until next winter. No post goes in or out of Larkmere for a year.” Last night the sack was stolen at the foot of the pass by a thin figure in a coat made of envelopes. Fitch the hound tracked it up the road and found it dropped in a drift, half empty. Twelve letters are left. “Every one has to get where it is going,” says Tilda. “Before the thaw-bell rings in March. Or before the frost, whichever comes first.”',
    [
      task('1. Read the addresses', plain('Lay the twelve letters out on the counter and read who they are for', 'A baker, a ferrier, a miller. Two old friends. A child’s drawing for a grandmother. The Wren Sisters, jointly. A lamplighter’s boy, an old enemy, the pass-keeper. A petition for the thaw-bell, and one letter in a very careful hand addressed to nobody at all. Then Tilda slides one more across the counter: a blank envelope. “For yourself. Everyone should get one.”')),
      task('2. Write a letter to yourself', plain('Write three lines to yourself, seal it, and put it at the bottom of the sack', 'You will not remember tomorrow what you wrote. The wax is still warm when it goes in. Tilda says it will come out again when you need it.')),
      choose('3. Set out',
        check('Pack the saddlebags carefully, the letters on top, dry', 'int', ['lore'], 'You forget the soup flask, and discover it halfway down the lane, empty.', ['Everything has its place. Tilda nods approvingly and tucks a honey-cake in the top flap.', [gold(2), heal(1)]]),
        check('Ask Fitch to show you the way he came', 'wis', ['perception'], 'Fitch looks at you politely and sits down in the doorway.', ['Fitch trots out of the door and stops, ears up, looking back at you to make sure you are coming. You know what a good guide looks like.', [buff('roll', 1)]]),
      ),
    ]),
  page('Tallow Cross', 'lt_village',
    'Tallow Cross is the valley’s only market village and every chimney in it is smoking. At the corner of the green stands a bakery with steamed-up windows and a line out of the door. The baker, a very large man with flour to his elbows, is having trouble looking at you. You have a letter in your sack addressed to him in handwriting that is trying hard not to be recognised.',
    [choose('Choose one',
      ...deliver(1, 1, 'baker',
        check('Hand it over properly, at the back door, when nobody is looking', 'cha', ['social'], ['He drops a whole tray of rolls. Both of you pick them up without a word. It is, you think, the most romantic thing you have ever seen.', [heal(1)]], ['He reads it twice, very slowly, and goes quite pink. Then he stuffs a loaf into your bag and says nothing at all, with great feeling.', [gold(3), virtue(1)]]),
        plain('Slip it under the door of the post-box on the wall', 'It goes in. Whether he finds it before the pigeons do is a question for the afternoon.'),
      ),
      plain('Carry it a little further', 'You tuck it back into the sack. A letter like that can wait a day, you tell yourself, and the baker can wait a day. He cannot, particularly, but you have gone.'),
    )]),
  fight('Frost Sprites at Hollin Bridge', 'lt_bridge',
    'Hollin Bridge is a stone hump over a half-frozen river, and the ice on its rails is whispering. As you step on to it, glittering shapes peel off the stonework: two Frost Sprites, small as sparrows, bright as broken glass, who think everything warm is their business. They have noticed your flask.',
    ['lt_frostsprite', 'lt_frostsprite'], 2,
    'Frost Sprites! Keep your flask and your fingers.',
    ['The last sprite pops into a puff of glitter and the bridge is quiet. On the rail where it sat lies a little brass key-ring, left by whoever lost it last winter.', [gold(3)]],
    ['They steal the warmth out of your hands and leave you stiff and shaking, but they cannot keep it, and they leave. A bright coin is frozen into the rail.', [dmg(1)]]),
  page('The Ferrier’s Landing', 'lt_bridge',
    'Below the bridge, on either bank, stand two houses with their backs turned on each other. Fifty years ago the ferrier families fell out over a borrowed oar. The younger Ferrier is at the water’s edge breaking ice with a pole. “If that’s a letter from across the river you can put it back in the sack,” he says gruffly. It is a letter from across the river.',
    [choose('Choose one',
      ...deliver(1, 2, 'ferrier',
        check('Make him read it standing in the cold, with you holding the pole', 'cha', ['social'], ['He reads it and goes red and tells you to leave. But he does not throw it away, and that is something.', [dmg(1)]], ['“…she says she’s sorry about the oar,” he says at last. His voice cracks on the word. “Fifty years.” He rows across the river that same hour, with a pie under his arm.', [gold(4), virtue(2)]]),
        plain('Leave it on the oar-post, held down with a stone', 'It sits there in the wind. By dusk it has been picked up.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. Some grudges need a little more weather first.'),
    )]),
  page('Greywater Mill', 'lt_mill',
    'The mill at Greywater has been still for a month, its wheel locked in ice and its millrace as hard as glass. The miller, a lean cheerful woman called Odo Pargeter, is sitting on an upturned bucket trying to coax a sullen cat out of the flour bin. “I’m told there’s a letter,” she says, with the face of someone who has read the postmark and knows exactly what it is going to be.',
    [choose('Choose one',
      ...deliver(1, 3, 'miller',
        check('Read her the verse aloud, as it was written, all eleven lines', 'cha', ['social'], ['Halfway through, you realise it rhymes “heart” with “cart” and “start” and then, at some length, “artichoke”. She laughs until she cries. You cannot tell which.', [heal(1), virtue(1)]], ['It is a dreadful poem and she loves it. She asks you to read it again. By the third time the cat has come out of the flour bin to listen.', [gold(3), virtue(2)]]),
        plain('Pin it to the mill door with a wooden peg', 'She will find it in the morning, and know it by the artichoke before she reads a line.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. A very bad poem is an odd thing to carry up a mountain, but you will manage.'),
    )]),
  haven('Whistlestop Hut', 'lt_inn',
    'Whistlestop Hut is the post-riders’ waystation halfway to the mill race: one room, one stove, a hook for every coat in the valley and a great black kettle that is never, ever empty. Tilda’s nephew keeps it. He puts a bowl of something thick and hot in your hands and will not hear of payment. Tomorrow the road climbs, and the ice on the millrace is waiting.',
    { shop: SHOP_POST, icons: [{ kind: 'pickpocket', x: 30, y: 64 }], note: 'Rest and resupply.' }),
  boss('The Frost-Warden of the Mill', 'lt_mill',
    'Where the millrace runs under the mill, something stands up out of the ice. It is a figure of frozen water, three times your height, one arm a mill-paddle and a lantern frozen into its chest like a heart. It has kept the wheel from turning for so long that it has forgotten why; it knows only that nothing must move. The lantern flares as you step on the ice. “Still,” it says, in a voice like a cracking pond. “Be still.”',
    'lt_frostwarden', 3,
    'The Frost-Warden raises its paddle!',
    ['It cracks, from the lantern outward, and sits down in the millrace with a long sigh of meltwater. In the cold light of its chest there is something small and bright: a brass clock-key, and under it a tiny, perfect, unfrozen thaw-drop. “…Oh,” says the Frost-Warden, and is gone.', [gold(5), item('lt_soup')]],
    ['The paddle throws you clear across the mill yard into a snowbank. But the Frost-Warden has stopped, puzzled, and from its chest drops a bright brass key, as if it had meant to give it up all along.', [dmg(2)]]),

  // ---- Week two: the Candlewood and Crow's Rest ----
  page('Into the Candlewood', 'lt_candlewood',
    'The road climbs into the Candlewood, where for four hundred years the valley has hung lamps in the trees to keep the dark out of it. Thousands of them are lit and thousands are not, and the wood has the hush of a house where someone is sleeping. Snow sifts between the lamps. Fitch walks close at your heel and does not once stop to sniff.',
    [task('Travel', check3('Follow the lamps up the long switchback', 'con', ['travel'], ['The path forks, and forks again. By the time you find the road you have been round the same lamp three times.', [travel(1), dmg(1)]], ['A long, quiet, snowy climb between the lamps, and no harm in it.', [travel(1)]], ['A wood-cutter on his way down shows you a short-cut and shares his flask. “Mind the moths,” he says cheerfully, and goes.', [travel(1), heal(2)]]))]),
  page('The Lamp-Keepers’ Glade', 'lt_candlewood',
    'In a clearing hung with a hundred lamps, two old women are sitting on opposite ends of a log, not looking at each other. One is knitting. One is pretending to read. Between them lies a ladder, which neither will look at either. You have a single letter, addressed to both.',
    [choose('Choose one',
      ...deliver(2, 1, 'friends',
        check('Read it aloud to both of them at once, and sit on the log between them', 'cha', ['social'], ['They both start talking at once, each telling you the other was wrong about the ladder, and you cannot get a word in. But neither of them moves away.', [heal(1)]], ['“The ladder,” says one. “I never meant to keep it,” says the other. “I know,” says the first. And then, quietly, they both laugh. The knitting is put away and a flask comes out.', [gold(4), virtue(2)]]),
        plain('Lean it against the ladder where they will both see it', 'It stands there between them. After a very long time, one of them picks it up.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. You will leave this one to the lamps; they have a way of bringing people round.'),
    )]),
  fight('Moths in the Dark', 'lt_candlewood',
    'A dozen lamps go out together, one after another, and something rustles in the dark between them: Envelope Moths, pale and paper-winged, who eat the corners of unsent letters and have smelled the sack. Two of them come down on you like falling leaves.',
    ['lt_envmoth', 'lt_envmoth'], 2,
    'Envelope Moths! Not the letters!',
    ['The last moth flutters to the snow and lies still. The lamps come back on one by one, as if relieved. Under the moths’ wings you find a folded paper heart, only a little chewed.', [gold(3)]],
    ['They get a corner of one letter, but only a corner, and the sack is yours again by the time they scatter. The lamps slowly relight.', [dmg(1)]]),
  page('Crow’s Rest', 'lt_inn',
    'Crow’s Rest is a coaching inn at the top of the wood and tonight every room in it is full: carters, pedlars, a woman with seven geese, all snowed in and all cheerful about it. Mother Brisk, who keeps the place, carries three plates at once and a fourth in her teeth. In the corner a very old woman is sitting by the stove with a blanket over her knees, and on your sack there is a child’s drawing addressed to her.',
    [choose('Choose one',
      ...deliver(2, 2, 'drawing',
        check('Sit by her and describe the drawing, since her eyes are bad', 'wis', ['social'], ['You describe it badly. A lot of it is a horse. It turns out to be a dog. She laughs and pats your hand anyway.', [heal(1)]], ['“A tree,” she says, tracing the lines in the air, “and a red house, and two people holding hands under it.” Her eyes shine. “That is my daughter. And me.” Mother Brisk quietly brings two bowls of soup.', [gold(3), virtue(2)]]),
        plain('Pin it to the wall above her chair', 'The drawing looks down on her from the whitewash. She finds it when she wakes.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. She is asleep, and the drawing can keep.'),
    )]),
  page('Snowed In', 'lt_inn',
    'By midnight it is snowing so hard you cannot see the stable across the yard. Every sleeper at Crow’s Rest is on the floor of the taproom, and in the post-room at the back, by a single candle, two identical women are sorting a heap of letters and arguing in whispers. These are the Wren Sisters, the best sorters of post in the valley and the only two people who have never agreed about how. You have one letter, signed by both of them.',
    [choose('Choose one',
      ...deliver(2, 3, 'wrens',
        check('Hold the letter up to the candle so each can read her half at once', 'int', ['lore'], ['One of them reads from the top and one from the bottom, and neither can make any sense of it. They begin to argue about the handwriting.', [dmg(1)]], ['Each half is a thank-you. Each wrote it without telling the other, and neither says a word. They simply put down the post and look at one another for a long time.', [gold(4), virtue(2)]]),
        plain('Slip it between the two stacks and leave them to find it', 'It lies there until the first of them reaches for it. At least one of them is going to cry.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. The sisters are sorting, and nobody has ever interrupted that.'),
    )]),
  haven('The Warm Hearth', 'lt_inn',
    'By morning the snow has stopped, and Mother Brisk finds you a corner by the great stove that has not gone out in sixty years. She hands you a hot loaf, a pot of honey and a map drawn on the back of a bill in several colours of ink. Tonight the whole inn sings in the taproom, and you are asked to join.',
    { shop: SHOP_INN, level: 'The Candlewood behind you, the pass ahead. You have carried six letters over a frozen valley and the sack is a little lighter and you are a little stronger. You write it down.', note: 'Rest, level up, and resupply.' }),
  boss('The Hoar Stag', 'lt_pass',
    'The sleigh road runs through a hollow of dead pines and ends at a clearing, and in the clearing stands a stag made of white frost. His antlers are branches of hoarfrost; the snow-wolves run at his heel. Where he has walked, the trees are silent. He lowers his head, and the whole hollow goes quiet, quieter than snow, as if someone is holding a finger to the world’s lips.',
    'lt_hoarstag', 3,
    'The Hoar Stag lowers his antlers!',
    ['The stag staggers and goes down on his knees in the snow, breathing out clouds of frost. “So loud,” he says, gently, like a deer remembering how to speak. “You are all so loud. I only wanted it to be still.” In the snow where he knelt lies a smooth white horn.', [gold(5), item('lt_honeycake')]],
    ['His antlers throw you clear over the snow-bank. But he lets you go, and walks slowly away between the pines, and where he stood lies a smooth white horn, which you pick up out of a sort of respect.', [dmg(2)]]),

  // ---- Week three: the switchbacks ----
  page('The Switchbacks', 'lt_pass',
    'The pass climbs the mountain in long white zigzags and the wind on them comes round every bend with a different grievance. Above you, very small, a hut with a lit window sits on a shelf of rock. Above that, the road disappears into cloud.',
    [task('Travel', check3('Climb the first of the switchbacks into the wind', 'con', ['travel'], ['The wind has all of you to itself. By the top of the first turn you are numb to the elbows.', [travel(1), dmg(1)]], ['A hard, windy climb, and every turn brings you a little nearer.', [travel(1)]], ['A passing sledge slows for you, and the driver throws you a rug without a word. “Pass at dusk,” she calls back. “It closes.”', [travel(1), heal(2)]]))]),
  page('The Lamplighter’s Cottage', 'lt_cottage',
    'On a shelf of snow beside the road stands a small cottage with its window yellow, and in the doorway a boy of ten is stamping to keep warm. His father walks the Candlewood each dusk lighting the lamps. In your sack is a parcel and a note: a pair of red mittens, and under them a line in a mother’s hand. “She sent them from the south,” the boy says, looking at the parcel. “She said she would.”',
    [choose('Choose one',
      ...deliver(3, 1, 'mittens',
        check('Read him the note first, and put the mittens on him yourself', 'wis', ['social'], ['His hands are too cold for the mittens, and you have to warm them in yours first. It takes a while. The boy is very patient about it.', [heal(1)]], ['“Be good, be warm, come home soon,” you read, and he repeats it, word by word, as though learning it by heart. He holds his red hands up to the lamplight and grins.', [gold(3), virtue(2)]]),
        plain('Hand him the parcel and let him open it himself', 'He tears it open, and laughs, and pulls on both mittens at once. His father waves from the lamp-pole.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. The boy is already looking at the road to see what comes next. You will come back, you promise.'),
    )]),
  fight('Wolves on the Ice', 'lt_pass',
    'The path crosses a sheet of black ice, and out on it, with their coal-bright eyes fixed on you, stand two Drift Wolves, hounds of packed snow that melt a little whenever they growl. They are the Hoar Stag’s pack, and they have lost their master’s trail, and they would like to follow yours.',
    ['lt_driftwolf', 'lt_driftwolf'], 2,
    'Drift Wolves! Keep your feet on the ice.',
    ['The last wolf collapses into a heap of wet snow and the ice stops groaning. In the slush lies a collar of braided silver wire, still faintly warm.', [gold(3)]],
    ['They drive you off the ice and across a drift, soaking and bruised, but you keep the sack above your head all the way, and they give up at the road.', [dmg(1)]]),
  page('The Old Enemy’s Door', 'lt_cottage',
    'Down a lane off the pass road stands the house of a man who has not spoken to anyone for ten years. The shutters are closed and the snow in his yard is unmarked. In your sack is a letter addressed to him in the hand of the one person he has hated longest, and the postmark is smudged, as if the writer had held it for a long time before letting go.',
    [choose('Choose one',
      ...deliver(3, 2, 'enemy',
        check('Knock, wait, and put it into his hand yourself when he opens the door', 'cha', ['social'], ['He opens the door a crack and sees you and slams it again, hard. You post the letter under the door. A long while later, you hear the paper being picked up.', [dmg(1)]], ['The door opens. He looks at the letter, and at you, and at the letter. “…What does it say?” “I don’t know,” you say, truthfully. “You’d better find out.” He takes it in both hands, and does not close the door.', [gold(4), virtue(2)]]),
        plain('Post it under the door and walk away without waiting', 'You hear nothing at all. But on your way down the lane, a shutter opens behind you.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. It has waited ten years. It can wait a little longer, you think, and are not sure you are right.'),
    )]),
  fight('Hushing Snowmen', 'lt_pass',
    'Two snowmen stand beside the road, one on each side, each holding a mittened finger to its lips. As you pass, they turn their heads, and every sound in the valley goes out like a candle: your footsteps, the wind, your own breath. They have been told that nothing is to be said, written or sung, and they are good at their job.',
    ['lt_snowman', 'lt_snowman'], 2,
    'Hushing Snowmen! They want everything quiet.',
    ['The last snowman slumps, finger still to its lips, and the wind whooshes back into the world like a shout. At its feet, quite dry, sits a small round tin of sweets.', [gold(3)]],
    ['They hush you until your ears ring, but you push through, and the sound comes back as you pass the last of them, all at once. Someone has left a tin of sweets in the snow.', [dmg(1)]]),
  haven('Last Light', 'lt_gate',
    'Last Light is the pass-keeper’s hut, a low stone house under the lip of the Gate itself, with a lamp in the window that has not been out in a hundred years. Old Corwin Hale lets you in and stamps the snow off your boots for you. He does not look at the sack, but he looks at it as hard as a person can without looking. You have a letter for him from his daughter.',
    {
      shop: SHOP_LAST,
      steps: [choose('Choose one',
        ...deliver(3, 3, 'keeper',
          check('Read it to him by the stove, slowly, in your best voice', 'cha', ['social'], ['He asks you to stop halfway, and to start again, and to stop. He sits for a long while with his hands over his face, and says it is only the smoke.', [heal(1)]], ['“…I’ll be home for the thaw. Light the lamp. Love, Beth.” He is quiet for so long you think he has not heard. Then: “I have been lighting it for ten years.” He gives you a bowl of stew and two mugs, and does not stop smiling.', [gold(4), virtue(2)]]),
          plain('Leave it on the mantel by the lamp, where he will see it first', 'It sits against the lamp-glass. He goes quiet, and then takes it down very carefully, like something that might spill.'),
        ),
        plain('Carry it a little further', 'You tuck it back in the sack and stay quiet. Some letters need a better evening than this one.'),
      )],
      level: 'Last Light, the Gate above, the whole pass behind. You are tired, warm, and rather more than you were at Tallow Cross. You write it down.',
      note: 'Rest, level up, and resupply.',
    }),
  boss('The Closing Keeper', 'lt_gate',
    'In the shadow of the Closing Gate stands the Keeper: a gatekeeper of old iron, half statue, half winter, who has shut Sallow Pass at the end of every February since before the valley had a name. This year he has been told to shut it early, and he has taken the order very seriously. He lifts one huge iron hand and the Gate groans on its hinges. “The pass,” he says, “is closing.”',
    'lt_closingkeeper', 3,
    'The Closing Keeper swings the Gate!',
    ['The Keeper stops with the Gate half shut, and then, slowly, sets it back. “Who gave the order?” he says. “I cannot recall.” He sits down on the step of Last Light with a clank, and for the first time in all his years, he rests. Beside him lies an old iron key.', [gold(6), item('lt_soup')]],
    ['The Gate slams on your heels and throws you into the snow. But the Keeper stops, puzzled, with it half closed; and beside him on the step, where he had been sitting, lies an old iron key.', [dmg(2)]]),

  // ---- Week four: through the Gate ----
  page('The Letter to Yourself', 'lt_gate',
    'In the grey before sunrise, in the lee of the Gate, you dig down to the bottom of the sack and find, under all the rest, a single envelope you sealed yourself in Pennywick. You had forgotten it. You turn it over. The wax still has your thumb in it.',
    [choose('Choose one',
      ...deliver(4, 1, 'yourself',
        check('Read it standing, aloud, and mean every line', 'wis', ['lore'], ['Your voice cracks on the second line, and by the third you have to stop and start over. But you get to the end, and it was, you decide, worth hearing.', [heal(1)]], ['Three lines, in your own hand. They tell you something you knew once and had forgotten, and you read them twice, and fold them away somewhere close to your heart.', [gold(3), virtue(2), buff('roll', 1)]]),
        plain('Read it silently, and tuck it into your coat', 'You do not read it aloud. But you read it twice, and your shoulders go down an inch.'),
      ),
      plain('Carry it a little further', 'You tuck it back into the sack. You will read it when you need it, you tell yourself, and you are almost sure you will know when.'),
    )]),
  page('The Thaw-Bell Petition', 'lt_gate',
    'Above the Gate, in a little stone belfry crusted with ice, hangs the thaw-bell. It has rung on the first of March for eight hundred years, and the frost has crept into its clapper. Under the belfry sits the Bell-Warden, a woman called Marjory Flint, trying to chip it free with a teaspoon. In your sack is a petition, signed by every household in the valley, asking for it to ring.',
    [choose('Choose one',
      ...deliver(4, 2, 'petition',
        check('Read her every name, one by one, and let her hear the whole valley', 'cha', ['social'], ['It takes a very long time. Somewhere in the Ds she starts to cry, and from the Fs onward you have to keep your own voice steady.', [dmg(1)]], ['“Ambry. Brisk. Ferrier. Hale. Marrow. Pargeter. The Wrens.” The Warden listens to all of them, and by the last she is on her feet. “That’s the whole valley,” she says. She hangs the paper from the bell-rope with a knot.', [gold(4), virtue(2)]]),
        plain('Pin it to the bell-rope and leave her to find it', 'The paper twists in the wind, and the Warden, turning round, sees it, and goes still.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. There is time, you tell yourself, and there is not very much of it.'),
    )]),
  fight('Crows on the Stair', 'lt_pass',
    'The stair up to the belfry is a spiral of black ice, and at its foot a flock of Chimney Crows has taken a great interest in the sack. Sooty and bright-eyed and very, very clever, they steal anything folded, shiny or sealed and hide it somewhere high. Two of them have already landed on your shoulders.',
    ['lt_chimneycrow', 'lt_chimneycrow'], 2,
    'Chimney Crows! Hold on to the sack!',
    ['The last crow flaps off with a furious croak and a single small, round button. The sack is still full, and still yours.', [gold(3)]],
    ['They get one tiny, shiny thing, a button off your coat, and are gone with it in a cloud of rude laughter. The sack is still full.', [dmg(1)]]),
  page('The Signs of the Thaw', 'lt_dawn',
    'It is the oddest thing: the day is no warmer, but the whole mountain feels different. A drip falls from an icicle, once, and everyone on the ledge stops to listen to it. A robin sits on the Gate and looks at you with its head on one side. Somewhere under the snow, a stream clears its throat.',
    [choose('Choose one',
      check('Climb up and listen for where the thaw is starting', 'wis', ['perception'], ['You find a drip, and a drip, and another, and none of them tells you anything but that it is cold.', [dmg(1)]], ['You find it: a thin crack of running water under the belfry, cold and clear and moving at last. You follow it with your eyes all the way down the mountain to a dark, still village, and you know where it will go.', [buff('roll', 1), gold(2)]]),
      check('Feed the robin the crumbs of Mother Brisk’s loaf', 'cha', ['social'], 'The robin takes all of them and goes, without any thanks at all.', ['The robin eats from your palm, tilts its head, and sings three bright notes from the top of the Gate. In the whole white world it is the only sound, and it is enough.', [heal(2), virtue(1)]]),
    )]),
  page('The Undelivered’s Letter', 'lt_cottage',
    'At the end of Gate Lane, almost buried in drifts, stands a house with every window shut and no smoke from the chimney. It is the oldest house in the valley, and the sign over the door has been scraped bare. In the deepest fold of your sack is the last letter, the one in the very careful hand, addressed to nobody, which was dropped out of a coat made of envelopes. On the back, in smaller writing: “To whoever lives here.”',
    [choose('Choose one',
      ...deliver(4, 3, 'undelivered',
        check('Knock, and when nobody answers, read it aloud to the empty house', 'wis', ['lore'], ['You get halfway through before the silence closes in and you lose your nerve. But the house has heard it, and somewhere inside, a board creaks.', [dmg(1)]], ['“I kept all your words so you would not be lost,” you read. “I am sorry I kept them so long.” The house is silent. And then, somewhere inside, a single lamp is lit, and the smoke stirs in the chimney.', [gold(4), virtue(2)]]),
        plain('Slip it through the letterbox of the old door', 'It falls on the floor of the dark hall with a faint, papery sound. A moment later, you think you hear footsteps.'),
      ),
      plain('Carry it a little further', 'You tuck it back in the sack. It has waited a very long time. You are almost sorry.'),
    )]),
  haven('Last Light, One More Night', 'lt_gate',
    'You sleep in Corwin’s spare room with Fitch across your feet and wake in the dark with the whole house humming. Outside, the sky over the Gate is the colour of a pigeon’s wing and the wind has dropped entirely. Corwin does not say anything about it. He gives you a mug, and a clean pair of socks, and a long look. Tomorrow the Closing comes.',
    { shop: SHOP_LAST, note: 'Rest and resupply.' }),
  boss('The Undelivered', 'lt_gate',
    'At the top of the pass, at the Gate itself, in the last of the light, a thin figure waits in a long coat sewn from envelopes. They rustle with every step, every word that nobody said. The Undelivered holds out a hand, and the sack in yours grows heavy. “It is the last night,” they say, in a voice like a fall of old paper. “Let the valley be still, and quiet, and kept. Nothing said can be unsaid, and nothing unsent can be lost.” Behind them, the thaw-bell hangs in its belfry, and has been waiting.',
    'lt_undelivered', 4,
    'The Undelivered will not go quietly!',
    ['The coat splits, and a thousand unsent words fly out of it on the wind, each to find its own door. The Undelivered sits down in the snow among the empty envelopes, very small, very old, and not alone. Behind you, the thaw-bell rings, once, twice, a long clear peal over the whole of Larkmere, and the Gate swings wide.', [gold(8), item('lt_clapper')]],
    ['The coat’s storm of paper throws you to the ground. But the thaw-bell has begun to ring, a long clear peal over all of Larkmere, and the Undelivered, for all their strength, cannot silence it. They sit down among the empty envelopes, tired, and not alone.', [dmg(2), item('lt_clapper')]],
  ),
]

// The last page's steps are the valley's answer: one block for each week's letters.
const ANSWERS: Step[] = [
  weekBlock(1, 'The valley floor',
    ['The valley floor writes back', 'A string of lights comes on in Tallow Cross, one by one, and then a ferry-bell rings in the dark. A baker, a ferrier and a miller have sent their answers up the mountain on the wind, and all three say the same thing: thank you.', [heal(2), gold(2)]],
    ['The valley floor remembers you', 'Some of the lights are lit in Tallow Cross, and a ferry-bell rings once in the dark. It is enough to hear it.']),
  weekBlock(2, 'The Candlewood and Crow’s Rest',
    ['The wood and the inn write back', 'The lamps of the Candlewood flicker from end to end, and at Crow’s Rest a window opens. Two old friends, a grandmother and two sisters are singing the same song, in four different keys, and you can hear all of them.', [heal(2), gold(2)]],
    ['The wood and the inn remember you', 'A few lamps flicker among the trees, and somewhere in Crow’s Rest a single voice is raised in song.']),
  weekBlock(3, 'The switchbacks',
    ['The switchbacks write back', 'Down the pass road three small lights come up together: a lamplighter’s boy in red mittens, an old man whose door is open at last, and a pass-keeper’s lamp at Last Light that is burning twice as bright.', [heal(2), gold(2)]],
    ['The switchbacks remember you', 'A boy waves from a lit window, and the lamp at Last Light burns steady. It is enough.']),
  weekBlock(4, 'The Gate',
    ['The Gate writes back', 'A letter to yourself, a petition, and a very old letter from an empty house all say the same thing at the same moment, and it reaches you through the wind as warmth. The coat of envelopes loosens, ever so slightly, at the collar.', [heal(3), buff('roll', 1)]],
    ['The Gate remembers you', 'The belfry creaks, and the wind carries a little warmth. The coat of envelopes is rustling, uncertain.']),
]

/** Page 29, February 29: the Leap Letter. A pure epilogue; nothing here is needed for the ending. */
const LEAP_PAGE: Draft = page('The Leap Letter', 'lt_dawn',
  'There is a day this year that most years do not have: a spare day, lent by the calendar and not yet spent. You wake at Last Light to find Fitch sitting very upright by the door, and on the doorstep a single envelope that was not there when you went to bed. It is addressed to you, in a hand like old paper, and the postmark is today’s: February the twenty-ninth, which has no business being on any postmark at all.',
  [
    task('1. Open it', plain('Break the wax and read it', 'It is a thank-you note, in a very old, very careful hand. The writer thanks you for the letters, and for the quiet that was not kept, and for the day. “I kept all your words so you would not be lost,” it ends, “and now I find I would rather you were found. With love, from the one who was never delivered.”', [gold(5), virtue(2)])),
    task('2. Look out at the valley', plain('Walk to the edge of the Gate and look down at Larkmere', 'Smoke rises from every chimney in the valley, a thousand threads of it, all the way down to Pennywick. Someone is sweeping a doorstep. Someone is laughing. On the roof of the Post-House a flag you have never seen is flying, and it has an envelope on it.')),
    {
      title: 'The last letter',
      options: [
        { label: 'Every letter found its door', result: 'Under the postmark, in the corner, a small pressed heart: twelve of them, one for each letter, and one for you. It is the best post you ever got.', effects: [item('lt_leapstamp')], requires: weekFlag(4), hideLocked: true },
        { label: 'Some letters are still on their way', result: 'Under the postmark, in the corner, a small pressed heart for each letter that found its door. For the rest, a single line: “They will come, in their own time.” You tuck the stamp in your pocket.', effects: [item('lt_leapstamp')], requires: `!${weekFlag(4)}`, hideLocked: true },
      ],
    },
  ],
  { note: 'A secret page that only exists in a leap year. Nothing here changes the ending.' })

/**
 * Give each draft its February date: pages 1 to 28 are February 1 to 28, and
 * the leap-day page carries no date of its own, so it falls on the 29th.
 */
export function dateFebruary(drafts: Draft[]): Day[] {
  if (drafts.length !== 29) throw new Error(`Letters Before the Thaw needs 28 pages and a leap-day page, got ${drafts.length}`)
  return drafts.map((d, i) => {
    const { wk: _wk, ...rest } = d
    void _wk
    return i < 28 ? { ...rest, id: `lt-${i + 1}`, month: 2, day: i + 1 } : { ...rest, id: 'lt-29' }
  })
}

// The last boss page opens with the valley's answers (steps come before the fight).
const LAST = DRAFTS[DRAFTS.length - 1]
LAST.steps = [...ANSWERS, ...LAST.steps]

export const DAYS: Day[] = withOpenings(dateFebruary([...DRAFTS, LEAP_PAGE]), OPENINGS)
