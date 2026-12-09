// The Bottled Wind: the line that opens each page, carrying on from the day
// before. Never names a hero: whoever you play, it's "you". Some openings
// notice which winds were freed (`if: 'mw_wind_<wind>'`).
import type { Opening } from '../../../../engine/types'
import { afterFight } from '../../../openings'

export const OPENINGS: Record<string, string | Opening[]> = {
  'mw-2': 'You go down into Tetherby with the ribbon on your arm and the cracked jar under it, and every shutter in the town hangs perfectly still.',
  'mw-3': afterFight('mw-2',
    'The Ropewalk is warm again and the rope-makers are back at work. Up on Long Meadow, the sowers are standing about with nothing to do.',
    'You leave the Ropewalk still shivering. Up on Long Meadow, the sowers are standing about with nothing to do.'),
  'mw-4': [
    { if: 'mw_wind_sowing', text: 'You fall asleep with the smell of earth coming in at the window, and a little warm wind going round the room, and something moving in your coat.' },
    { text: 'You fall asleep with the window open and nothing coming in at all, and something moving in your coat.' },
  ],
  'mw-5': 'With a sprite in your buttonhole counting out loud, you climb the hill to Whirling Mill.',
  'mw-6': [
    { if: 'mw_wind_mill', text: 'Behind you, all the way down the hill, the mill sails creak round and round. Tetherby smells of baking for the first time in weeks.' },
    { text: 'Behind you the mill stands still against the sky, and the miller is still talking to it.' },
  ],
  'mw-7': 'You wake before dawn to a long, rusty, terrible creak from the hill, and a clank, and another clank, coming down.',
  'mw-8': afterFight('mw-7',
    'The weathercock stands in the mill yard, stuck and pointing. You turn your back on it and take the river road.',
    'You climb out of the duck-pond and take the river road, dripping, with the weathercock glaring after you.'),
  'mw-9': 'Gull Reach is so still you can hear a rope creak at the far end of the wharf.',
  'mw-10': [
    { if: 'mw_wind_gull', text: 'The gulls wake you, all of them, at once, at dawn. Your Pennyluck has brought friends.' },
    { text: 'The wharf is silent at dawn without its gulls. Your Pennyluck has brought friends.' },
  ],
  'mw-11': 'With four sprites in your buttonholes you go along the wharf to the biggest barge, which is covered in rooks.',
  'mw-12': afterFight('mw-11',
    'The rooks are gone and the barge is clear. Up at the lock, something long and glassy is jammed in the gates.',
    'You nurse your ears and walk up to the lock, where something long and glassy is jammed in the gates.'),
  'mw-13': [
    { if: 'mw_wind_barge', text: 'By evening the barges are going down the river in a line, sails full, and the lock-keeper has his kettle on.' },
    { text: 'By evening the barges are still lying at the wharf, and the lock-keeper has his kettle on.' },
  ],
  'mw-14': 'In the grey before morning the howl comes again from the downs, nearer, and the cottage cat goes under the bed.',
  'mw-15': afterFight('mw-14',
    'The downs are quiet behind you, the grass slowly standing up again. Ahead, beyond the hill, the beech trees are moving.',
    'You limp over the downs with grass in your hair. Ahead, beyond the hill, the beech trees are moving.'),
  'mw-16': 'In the heart of the wood the trapped breezes all go quiet at once, the way birds do before a storm.',
  'mw-17': afterFight('mw-16',
    'Every weathercock you can see from the edge of the wood is spinning. On a bare hill beyond, an old round house glints.',
    'You pull the holly out of your coat and climb out of the wood, and every weathercock you can see is spinning. On a bare hill beyond, an old round house glints.'),
  'mw-18': afterFight('mw-17',
    'The vanes are quiet on the roof. Inside the Weatherglass House every needle is pointing to “Change”, and none of them is moving.',
    'You suck your stung fingers and go inside, where every needle is pointing to “Change”, and none of them is moving.'),
  'mw-19': 'Evening comes slowly up the hill. The dials tremble, and the Pennylucks have gone very quiet.',
  'mw-20': 'You spend the whole day watching the light, and at dusk, when the day and the dark are even, you go down to the pond.',
  'mw-21': afterFight('mw-20',
    'You sleep, for once, until the sun wakes you, and the sun is up earlier than it was.',
    'You sleep, aching, until the sun wakes you, and the sun is up earlier than it was.'),
  'mw-22': 'Down in the oldest part of the orchard, something small and pink is hanging from a branch.',
  'mw-23': [
    { if: 'mw_wind_blossom', text: 'The orchard is all in blossom behind you, and in the warm air above it two old kites are flying with no one holding them.' },
    { text: 'The orchard is all in bud behind you, waiting, and above it two old kites are flying with no one holding them.' },
  ],
  'mw-24': afterFight('mw-23',
    'Two old kites fly happily on their strings in the apple tree as you go. Your Pennyluck is packing.',
    'Your scratches sting all the way to Long Meadow. Your Pennyluck is packing.'),
  'mw-25': 'You wake with no one in your buttonhole and an odd, light feeling, as though something were about to happen.',
  'mw-26': [
    { if: 'mw_wind_kite', text: 'A kite is flying over Tetherby as you leave it, high and steady. Ahead of you the Knoll is very green and very quiet.' },
    { text: 'The kites of Tetherby hang from their poles behind you. Ahead of you the Knoll is very green and very quiet.' },
  ],
  'mw-27': 'The farmer’s wife takes the washing in, still damp, and calls you in for supper.',
  'mw-28': 'The round green door in the side of the Knoll is open, and swept, and has a mat.',
  'mw-29': 'At the bottom of the stair is a room with a light in it, and a sound like someone very large breathing very carefully.',
  'mw-30': 'You sit with the giant all night, in his cellar, in the little house with no windows. In the morning, he stands up.',
  'mw-31': afterFight('mw-30',
    'You come up out of the Knoll into a soft, bright, windy morning, and behind you a giant comes up too, blinking.',
    'You come up out of the Knoll sore all over into a soft, bright, windy morning, and behind you a giant comes up too, blinking.'),
}
