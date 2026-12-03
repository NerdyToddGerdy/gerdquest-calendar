// Letters Before the Thaw: the line that opens each page, carrying on from the
// day before. Never names a hero: whoever you play, it's "you". Some openings
// notice which letters were delivered (`if: 'lt_d_<letter>'`).
import type { Opening } from '../../../../engine/types'
import { afterFight } from '../../../openings'

export const OPENINGS: Record<string, string | Opening[]> = {
  'lt-2': 'You set out from Pennywick before the sun is properly up, with Fitch trotting alongside and the sack bumping against your hip.',
  'lt-3': [
    { if: 'lt_d_baker', text: 'Behind you in Tallow Cross a window lights up, and someone is, you could swear, humming. The road drops towards the river.' },
    { text: 'You leave Tallow Cross with the baker’s letter still in the sack and a faint, uneasy feeling that the village is looking after you. The road drops towards the river.' },
  ],
  'lt-4': afterFight('lt-3',
    'The bridge is quiet and Fitch trots across it with his tail up. Below you, on the ice, two stubborn houses are looking away from each other.',
    'You cross the bridge a good deal colder than you started. Below you, two stubborn houses are looking away from each other.'),
  'lt-5': [
    { if: 'lt_d_ferrier', text: 'On your way up the lane you see a boat out on the river, two people in it, and one of them rowing very badly.' },
    { text: 'On your way up the lane you hear a pole breaking ice behind you, steadily, like a clock that has not forgiven anyone.' },
  ],
  'lt-6': 'The afternoon turns blue and the wind gets up. By the time you see the hut’s smoke you are leaning into it.',
  'lt-7': 'You wake before dawn to find Fitch growling at the door. Out in the mill yard, the millrace is shuddering.',
  'lt-8': afterFight('lt-7',
    'The mill wheel creaks over, once, as you leave. The Frost-Warden is a puddle on the ice, and the sun is on the road.',
    'You leave the mill a little battered. Behind you the wheel is turning, slowly, and the miller’s cat is on the roof.'),
  'lt-9': 'Higher up the wood the lamps are fewer, and where they burn, the snow around them is blue.',
  'lt-10': [
    { if: 'lt_d_friends', text: 'Behind you in the glade, two voices are laughing, and one of them is knitting again. Ahead, a dozen lamps go out together.' },
    { text: 'Behind you in the glade, nobody is speaking. Ahead, a dozen lamps go out together.' },
  ],
  'lt-11': afterFight('lt-10',
    'The lamps come on one by one as you leave the wood, and you can see the lights of Crow’s Rest in the dark.',
    'You limp out of the wood with a few torn corners and a few more lamps than before, and see the lights of Crow’s Rest.'),
  'lt-12': 'The snow has not stopped. By midnight the taproom is full of sleepers, and the only light is in the post-room at the back.',
  'lt-13': [
    { if: 'lt_d_wrens', text: 'In the morning the Wren Sisters are sorting the post side by side, humming the same tune in two different keys. Neither will meet your eye.' },
    { text: 'In the morning the Wren Sisters are sorting the post at opposite ends of a long table, not speaking, as usual.' },
  ],
  'lt-14': 'You leave Crow’s Rest at first light with a full stomach and a map in six colours. The sleigh road is white and silent.',
  'lt-15': afterFight('lt-14',
    'The hollow is quiet but it is an easy quiet now, the kind a held breath makes when it has been let go. The pass climbs ahead of you.',
    'The hollow is still quiet, but it is a loose, uncertain quiet, like a held breath. The pass climbs ahead of you.'),
  'lt-16': 'On a shelf of snow beside the road, a small window glows yellow, and a boy in the doorway is stamping his feet.',
  'lt-17': [
    { if: 'lt_d_mittens', text: 'Behind you a boy in red mittens is waving with both hands. Ahead, the path crosses a sheet of black ice.' },
    { text: 'Behind you the boy is still stamping his cold feet in the doorway. Ahead, the path crosses a sheet of black ice.' },
  ],
  'lt-18': afterFight('lt-17',
    'The ice is silent, the wolves are slush, and a sidelane drops away down the mountainside to a house with its shutters closed.',
    'You cross the ice sore and soaked. A sidelane drops away down the mountainside to a house with its shutters closed.'),
  'lt-19': [
    { if: 'lt_d_enemy', text: 'Back on the pass road you hear a shutter bang open behind you, and then, very faintly, a man’s voice, raised. Ahead, two snowmen are watching you.' },
    { text: 'Back on the pass road you hear nothing behind you at all. Ahead, two snowmen are watching you.' },
  ],
  'lt-20': afterFight('lt-19',
    'The wind is back, shouting, and the lamp of Last Light is a golden speck under the Gate above.',
    'The wind is back, shouting, and the lamp of Last Light is a golden speck under the Gate above. You limp towards it.'),
  'lt-21': 'You are woken by the cold: the Gate above Last Light is groaning on its hinges, a huge slow sound, as if the mountain were turning over in bed.',
  'lt-22': afterFight('lt-21',
    'The Gate stands half open and the Keeper sits on the step, a statue with his chin on his chest. It is the grey hour before sunrise.',
    'The Gate stands half open, the Keeper sitting heavily on the step. It is the grey hour before sunrise, and you are very sore.'),
  'lt-23': [
    { if: 'lt_d_yourself', text: 'You climb to the belfry with three lines in your pocket you have read twice, and a good deal less weight in the sack.' },
    { text: 'You climb to the belfry with the sack heavier than you would like and a cold, small spot in your chest where something unread is waiting.' },
  ],
  'lt-24': 'The stair to the belfry is a spiral of black ice, and above it something is flapping.',
  'lt-25': afterFight('lt-24',
    'You come down from the belfry with the sack still full and the ice quiet. The whole mountain is waiting for something.',
    'You come down from the belfry with the sack still full, a button short. The whole mountain is waiting for something.'),
  'lt-26': [
    { if: 'lt_d_petition', text: 'Down at Gate Lane, the thaw-bell’s rope is swinging, very slightly, though there is no wind. The last house is almost buried in snow.' },
    { text: 'Down at Gate Lane the wind is still, the thaw-bell silent above you, and the last house is almost buried in snow.' },
  ],
  'lt-27': 'You climb back to Last Light at dusk with the sack empty, or very nearly. The window is lit, and there is an extra bowl on the table.',
  'lt-28': 'Night falls on the last night of the month. The wind drops, and the sky over the Gate goes the colour of a pigeon’s wing, and somebody is waiting on the road.',
  'lt-29': afterFight('lt-28',
    'The thaw-bell has rung, the pass is open, and the valley is asleep. In the morning something is waiting on the doorstep that the calendar had no right to leave.',
    'The thaw-bell has rung and the pass is open, though you are aching all over. In the morning something is waiting on the doorstep that the calendar had no right to leave.'),
}
