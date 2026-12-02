// A Week at the Desk: the line that opens each page, carrying on from the one
// before. Never names a hero: whoever you chose, it's "you".
import type { Opening } from '../../../../engine/types'
import { afterFight } from '../../../openings'

export const OPENINGS: Record<string, string | Opening[]> = {
  'tu-2': 'Next morning Tack is already waiting on the garden wall, tapping its head against the bricks to hurry you along towards the quay.',
  'tu-3': 'With the boats unloaded and the tide board copied out, Tack leads you inland, to where the old rope bridge hangs over the river.',
  'tu-4': 'On the far side of the bridge the road runs straight into the town, and into the noise of the market on the square.',
  'tu-5': 'With your purse a little lighter or a little heavier, Tack steers you into the inn at the edge of the market, out of the crowd.',
  'tu-6': 'After a night under the inn’s roof, you wake to a small, wet sound: something is scrabbling about down in the cellar.',
  'tu-7': afterFight('tu-6',
    'The cellar is quiet again, and a little brighter. Tack, very pleased with itself, hops up to the top step and waits for you.',
    'The cellar is quiet again, though the Fog-mite’s laughter still seems to hang in the air. Tack waits on the top step, unbothered.'),
}
