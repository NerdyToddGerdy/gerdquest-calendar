// A Week at the Desk: the tutorial (#149). Seven pages, one of every kind the
// engine supports, each explained in a line or two by Tack, the drawing-pin who
// keeps the Calendar. Everything here is original to GerdQuest Calendar.
//
// What is covered (tests/tutorial-campaign.test.ts checks it, so a new kind of page or
// step gets added here too):
//   page 1  choose a hero (setHero), a "do it" step, a "choose one" step
//   page 2  "do all below, any order"
//   page 3  a check with low, middle and high results
//   page 4  hidden icons (loot and pickpocket) and a shop with a hire
//   page 5  gear: found and put on
//   page 6  a short fight with one easy foe, and a forgiving loss
//   page 7  a rest, Rank, wax seals and the holiday pause in Tack's words, then the end (the "Congratulations" card, in the app)
// Left to the campaigns that use them: vehicles and dogfights, legacy marks,
// and the Sunday lottery (it appears by itself on whichever page falls on a Sunday).
import type { Day, Effect, Option, Step } from '../../../../engine/types'
import { withOpenings } from '../../../openings'
import { OPENINGS } from './openings'
import { check3, dmg, fight, gold, heal, item, levelUp, page, pick, plain, task } from '../../../authoring'

const hero = (heroId: string, label: string, result: string): Option => ({
  label,
  result,
  effects: [{ type: 'setHero', heroId, carry: ['inventory'] }, gold(8)] as Effect[],
})

const SHOP = [
  { id: 'ration', price: 1 },
  { id: 'mendwater', price: 5 },
  { id: 'emberflask', price: 4 },
  { id: 'gullhelm', price: 10 },
  { id: 'wardencoat', price: 12 },
]

const steps1: Step[] = [
  pick('1. Choose your hero',
    hero('wren', 'Wren Ashvale, Lantern Warden: steady and tough', 'Wren nods once. “Point me at the dark.”'),
    hero('isolde', 'Isolde Brack, Tidecaller: clever, with the sea on her side', 'Isolde smiles. “The tide told me you would ask.”'),
    hero('corin', 'Corin Vale, Gutter Charmer: quick hands, quicker tongue', 'Corin grins and pockets a pencil. “Only borrowing.”'),
  ),
  task('2. Do it', plain('Pin your name to the first page', 'Tack squeaks with pleasure and tucks a few coins into your pocket for luck.', [gold(2)])),
  pick('3. Choose one',
    plain('Take the long way round the garden', 'The long way is pleasant, and you find a trail ration under a bush.', [item('ration')]),
    plain('Take the short way through the hedge', 'The short way is quick, and a bramble leaves a coin in your sleeve.', [gold(2)]),
  ),
]

export const DRAFTS = [
  page('Welcome to the Calendar', 'tower',
    'A drawing-pin the size of your thumb scoots across the first page and stops at your feet. “I’m Tack,” says the pin. “I keep the Calendar. One page a day, and every page asks you for something. This week I’ll show you every kind there is, so nothing surprises you later. All seven pages are open already, so go as fast as you like.”',
    steps1,
    { note: 'Three steps. A step with one button is a Do it: press it. A step with several is a Choose: pick one. Steps go in order. These practice pages are dated last week, so each gets a plain seal when you finish it.' }),

  page('A Busy Morning', 'harbor',
    'Tack hops from stall to stall along the quay. “Some pages hand you a list. You must do everything on it, but in any order you like. Start wherever you want.”',
    [
      task('Cheer the fishers', plain('Wave to the boats coming in', 'The fishers wave back and toss you a coin for your trouble.', [gold(2)])),
      task('Mind the nets', plain('Help untangle a heap of net', 'It takes a while, but the net-mender trades you a vial of mendwater.', [item('mendwater')])),
      task('Read the tide board', plain('Copy the tide times into your notes', 'Handy to know. You feel a little more ready for anything.', [heal(1)])),
    ],
    { anyOrder: true, note: 'Do all three, in any order. The page is done when every step is.' }),

  page('The Dice Decide', 'bridge',
    'The old rope bridge sways. “When things aren’t certain, you roll a d20, add a bonus from your hero, and see which result band you land in,” says Tack, from your hat. “Low is a stumble, middle is fine, high is a triumph. Whichever you get, you carry on.”',
    [
      {
        title: 'Cross the bridge',
        options: [
          check3('Walk across steadily', 'dex', ['physical'],
            ['You wobble, grab a rope, and arrive with scraped knuckles.', [dmg(1)]],
            'You cross without trouble and wave from the far side.',
            ['You skip across so lightly that a gust of wind carries a few coins into your pocket.', [gold(4)]],
          ),
        ],
      },
    ],
    { note: 'A check: roll d20 and add your trait. The bar shows which result each number gives. You can use a die from your sheet before you roll.' }),

  page('Market Day', 'inn',
    'The market is loud and sticky. “Look closely at the picture,” says Tack. “Small icons are hiding in it: press one to find out what. Then spend your coins at the stall below, and meet Pip, who is looking for work.”',
    [task('Smell the pies', plain('Follow your nose past the pie stall', 'You buy nothing, but the baker waves you on with a smile.'))],
    {
      icons: [{ kind: 'loot', x: 70, y: 62 }, { kind: 'pickpocket', x: 26, y: 66 }],
      shop: { items: SHOP, hires: ['pip'] },
      note: 'Look for the glowing spots in the picture. The shop sells what you need, and a hire (a companion) comes along for a fee.',
    }),

  page('Dressing for the Road', 'inn',
    'Tack points a pin at a coat-hook. “Gear is what you wear: a helm, a coat, boots. Open your hero sheet and put it on. It makes you tougher for every page after this one. You can swap it again whenever you rest or find something new.”',
    [
      task('Check the hook', plain('Look at what the innkeeper left on the hook', 'A battered helm and a good wool coat. “Take them,” says the innkeeper. “Someone left them years ago.”', [item('gullhelm'), item('wardencoat')])),
    ],
    { note: 'Gear: open your hero sheet and put on the helm and the coat. A shop sells more, if you have the coins.' }),

  fight('A Small Fright', 'cellar',
    'Something chitters in the cellar. “A fight is a few rounds,” says Tack, from behind a barrel. “Each round you roll to hit, then to hurt it, then to defend. This one is very small and a little bit rude. It can’t do you much harm.”',
    ['fogmite'], 2,
    'A Fog-mite! Roll to hit it, roll to hurt it, and roll to guard yourself.',
    ['The Fog-mite pops like a soap bubble. A coin rolls out of the cloud.', [gold(3)]],
    ['The Fog-mite nips you once and scuttles off. That is all that happens when you lose a fight in the tutorial.', [dmg(1)]],
    { note: 'A fight lasts a set number of rounds. Win and you get the reward. Lose and you take a small hit, and the story goes on.' }),

  page('A Rest, and Then the End', 'tower',
    'Back on the top step, Tack sits on your shoulder. “Last page of the week. On a rest page you can sleep to mend your hurts and refill your abilities, and shop if there’s a stall. One more thing before you go. Every page you finish earns XP for your token, and each rank unlocks something new. In a real campaign, finish a page on its own day and it gets a wax seal and a little extra XP. Catching up later is fine too, and never costs you anything. Going away? Pause in Settings and your seals will wait. When you’re ready, finish the page and I’ll turn the final leaf.”',
    [task('Take stock', plain('Look back on the week', 'You feel sturdier and wiser than you did when it began.', [levelUp]))],
    { rest: true, shop: { items: SHOP }, note: 'A rest page: use the Rest button to heal and refill abilities. This one also levels you up, as some pages do.' }),
]

export const DAYS: Day[] = withOpenings(
  DRAFTS.map((d, i) => {
    const { wk: _wk, ...rest } = d
    void _wk
    return { ...rest, id: `tu-${i + 1}`, month: 1, day: i + 1 }
  }),
  OPENINGS,
)
