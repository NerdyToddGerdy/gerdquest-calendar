// The Bottled Wind: original heroes, abilities, items and enemies for the March
// campaign. Spring winds, kite-flying, sowing by the wind and "in like a lion,
// out like a lamb" are public folklore; every character, place and creature
// below (the Pennylucks included) is original to GerdQuest Calendar.
import type { AbilityDef, ContentPack, EnemyDef, HeroDef, ItemDef } from '../../../engine/types'

const abilities: AbilityDef[] = [
  // Ottoline Spindrift: Kite-Maker
  { id: 'mw_ab_readair', name: 'Read the Air', kind: 'passive', bonus: 2, tags: ['perception', 'travel'], text: '+2 to noticing which way things are about to go, and getting there first.' },
  { id: 'mw_ab_tailsnap', name: 'Tail Snap', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['attack'], text: 'Twice per Rest: a kite-tail cracked like a whip. Add d6 to an Attack roll.' },
  { id: 'mw_ab_updraft', name: 'Updraft', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['defense', 'check'], text: 'Twice per Rest: a lift just when you need it. Add d6 to a Defense roll or a check.' },
  { id: 'mw_ab_mendspar', name: 'Mend the Spar', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 2, text: 'Once per Rest: a twist of string, a dab of glue, as good as new. Recover d6+2 health.' },
  { id: 'mw_ab_highflier', name: 'High Flier', kind: 'addDie', per: 'rest', uses: 1, die: 10, slots: ['damage'], text: 'Once per Rest: everything on one long swoop. Add d10 to a Damage roll.' },

  // Cuthbert Sowell: Seed-Sower
  { id: 'mw_ab_broadcast', name: 'Broadcast', kind: 'passive', bonus: 2, tags: ['physical', 'travel'], text: '+2 to striding, carrying, and covering a whole field before lunch.' },
  { id: 'mw_ab_grit', name: 'Handful of Grit', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['attack', 'check'], text: 'Twice per Rest: whatever is in the seed-bag, thrown hard. Add d6 to an Attack roll or a check.' },
  { id: 'mw_ab_furrow', name: 'Furrow Line', kind: 'addDie', per: 'rest', uses: 1, die: 8, slots: ['damage'], text: 'Once per Rest: straight and deep, like ploughing. Add d8 to a Damage roll.' },
  { id: 'mw_ab_secondsow', name: 'Second Sowing', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: if it didn’t take, sow it again. Reroll any d20.' },
  { id: 'mw_ab_tonic', name: 'Spring Tonic', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 3, text: 'Once per Rest: nettle, dandelion and something you would rather not know. Recover d6+3 health.' },

  // Nell Gannet: Barge Pilot
  { id: 'mw_ab_helm', name: 'Steady Helm', kind: 'passive', bonus: 2, tags: ['social', 'travel'], text: '+2 to talking people round, and steering anything that floats.' },
  { id: 'mw_ab_boathook', name: 'Boathook', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['attack'], text: 'Twice per Rest: long, hooked and handy. Add d6 to an Attack roll.' },
  { id: 'mw_ab_hardabout', name: 'Hard About', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['defense'], text: 'Twice per Rest: swing the whole barge out of the way. Add d6 to a Defense roll.' },
  { id: 'mw_ab_tidesense', name: 'Tide Sense', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: wait for the water to turn. Reroll any d20.' },
  { id: 'mw_ab_biscuit', name: 'Ship’s Biscuit', kind: 'heal', per: 'rest', uses: 1, die: 8, bonus: 1, text: 'Once per Rest: hard as a brick and twice as filling. Recover d8+1 health.' },

  // Aldous Pennyfeather: Weather-Reader
  { id: 'mw_ab_fallingglass', name: 'Falling Glass', kind: 'passive', bonus: 2, tags: ['lore', 'perception'], text: '+2 to reading skies, instruments, old books and the faces of worried people.' },
  { id: 'mw_ab_spark', name: 'Static Spark', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['damage'], text: 'Twice per Rest: rub the brass, point, and stand back. Add d6 to a Damage roll.' },
  { id: 'mw_ab_isobar', name: 'Isobar', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['check', 'defense'], text: 'Twice per Rest: you saw it coming on the chart. Add d6 to a check or a Defense roll.' },
  { id: 'mw_ab_clearspell', name: 'Clear Spell', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 2, text: 'Once per Rest: a break in the weather, and a sit-down. Recover d6+2 health.' },
  { id: 'mw_ab_eyestorm', name: 'Eye of the Storm', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: in the calm middle of it all, try again. Reroll any d20.' },
]

const heroes: HeroDef[] = [
  {
    id: 'mw_ottoline',
    name: 'Ottoline Spindrift',
    title: 'Kite-Maker',
    blurb: 'Ottoline makes Tetherby’s best kites out of paper, cane and string, and has never met a gust she couldn’t use. She has not been without a breeze since she was four, and is taking it personally.',
    color: '#d0503a',
    traits: { str: 0, dex: 3, con: 1, int: 1, wis: 2, cha: 0 },
    maxHp: 11,
    atk: 2,
    def: 1,
    dmgDie: 8,
    weapon: 'Kite-cane and a long tail',
    glint: 4,
    abilities: ['mw_ab_readair', 'mw_ab_tailsnap', 'mw_ab_updraft'],
    levels: {
      2: { maxHp: 3, def: 1, traits: { con: 1 }, ability: 'mw_ab_mendspar' },
      3: { maxHp: 4, atk: 1, traits: { dex: 1 }, ability: 'mw_ab_highflier' },
    },
  },
  {
    id: 'mw_cuthbert',
    name: 'Cuthbert Sowell',
    title: 'Seed-Sower',
    blurb: 'Cuthbert sows the town’s fields the old way, by hand and by the wind, and is slightly lost without it. He has been practising on the windowsill. The windowsill is now very green.',
    color: '#6a8a3a',
    traits: { str: 3, dex: 1, con: 2, int: -1, wis: 2, cha: 0 },
    maxHp: 13,
    atk: 2,
    def: 1,
    dmgDie: 8,
    weapon: 'Seed-bag and a thumbstick',
    glint: 3,
    abilities: ['mw_ab_broadcast', 'mw_ab_grit', 'mw_ab_furrow'],
    levels: {
      2: { maxHp: 4, def: 1, traits: { wis: 1 }, ability: 'mw_ab_secondsow' },
      3: { maxHp: 3, atk: 1, traits: { str: 1 }, ability: 'mw_ab_tonic' },
    },
  },
  {
    id: 'mw_nell',
    name: 'Nell Gannet',
    title: 'Barge Pilot',
    blurb: 'Nell has steered barges up Gull Reach in every wind there is, except none, and none is turning out to be the hardest. She is bored stiff and has repainted her tiller twice.',
    color: '#2f6a8a',
    traits: { str: 1, dex: 1, con: 2, int: 0, wis: 1, cha: 2 },
    maxHp: 13,
    atk: 2,
    def: 1,
    dmgDie: 8,
    weapon: 'Boathook',
    glint: 3,
    abilities: ['mw_ab_helm', 'mw_ab_boathook', 'mw_ab_hardabout'],
    levels: {
      2: { maxHp: 4, def: 1, traits: { cha: 1 }, ability: 'mw_ab_tidesense' },
      3: { maxHp: 3, atk: 1, traits: { con: 1 }, ability: 'mw_ab_biscuit' },
    },
  },
  {
    id: 'mw_aldous',
    name: 'Aldous Pennyfeather',
    title: 'Weather-Reader',
    blurb: 'Aldous carries a pocket barometer, three notebooks and a theory for everything. The theory for this is that someone has taken the wind. He is pleased to be right, and very cross about it.',
    color: '#8a6a2e',
    traits: { str: -1, dex: 1, con: 1, int: 3, wis: 2, cha: 1 },
    maxHp: 11,
    atk: 1,
    def: 2,
    dmgDie: 8,
    weapon: 'Brass weather-rod',
    glint: 5,
    abilities: ['mw_ab_fallingglass', 'mw_ab_spark', 'mw_ab_isobar'],
    levels: {
      2: { maxHp: 3, def: 1, traits: { wis: 1 }, ability: 'mw_ab_clearspell' },
      3: { maxHp: 4, atk: 1, traits: { int: 1 }, ability: 'mw_ab_eyestorm' },
    },
  },
]

const enemies: EnemyDef[] = [
  { id: 'mw_draughtimp', name: 'Draught Imp', ac: 11, toughness: 3, hits: 11, dmg: 1, text: 'A sly little chill that squeezes under doors and up sleeves. With no wind to ride, it has been getting into everything.' },
  { id: 'mw_rook', name: 'Reach Rook', ac: 11, toughness: 4, hits: 11, dmg: 2, text: 'One of a gang of rooks that has taken over the becalmed barges, and is selling the cargo back to the bargemen.' },
  { id: 'mw_squall', name: 'Bluster Squall', ac: 12, toughness: 4, hits: 11, dmg: 2, text: 'A small, furious knot of weather in a very bad mood. It has been in a jar since October and would like a word with somebody.' },
  { id: 'mw_wasp', name: 'Weathervane Wasp', ac: 12, toughness: 3, hits: 11, dmg: 1, text: 'A copper wasp that has worked itself loose from a weathervane and now points angrily at whatever it is about to sting.' },
  { id: 'mw_kiteghost', name: 'Kite Ghost', ac: 10, toughness: 4, hits: 10, dmg: 1, text: 'A kite lost years ago that has learned to fly itself. It is mostly lonely, and a little bit pointy.' },
  // Bosses
  { id: 'mw_weathercock', name: 'The Rusted Weathercock', ac: 12, toughness: 6, hits: 12, dmg: 3, text: 'The iron rooster from the top of Whirling Mill. With no wind to turn him he stuck, and sulked, and rusted, and has climbed down to find out whose fault it is.' },
  { id: 'mw_gusthound', name: 'The Gust-Hound', ac: 13, toughness: 7, hits: 14, dmg: 4, text: 'A wind that got out of a cracked jar alone and ran wild on the downs. It is shaped like a great grey dog, mostly made of howl.' },
  { id: 'mw_heron', name: 'The Long-Night Heron', ac: 14, toughness: 8, hits: 17, dmg: 6, text: 'A grey heron of dusk, tall as a gatepost, who stands in the shallows of the evening and would like the nights to stay long, because the dark is where she fishes.' },
  { id: 'mw_hobb', name: 'Hobb Cramwell, the Jar-Giant', ac: 15, toughness: 10, hits: 19, dmg: 8, text: 'An enormous, nervous, very tidy giant in a mended coat, with a cork in every pocket. A storm took his roof when he was small. He is not going to let it happen again.' },
]

const items: ItemDef[] = [
  { id: 'mw_bun', name: 'Hot Cross Bun', kind: 'heal', die: 6, bonus: 3, price: 6, text: 'Recover d6+3 health. Sticky, spiced and still warm. Not usable during combat rounds.' },
  { id: 'mw_gingersnap', name: 'Ginger Snap', kind: 'pageBonus', stat: 'atk', amount: 1, price: 4, text: '+1 Attack for the rest of today. It bites back.' },
  { id: 'mw_button', name: 'Lucky Button', kind: 'reroll', carry: 3, price: 5, text: 'A brass button from a Pennyluck’s rent. Rub it to reroll one d20, and keep the new roll. Used up. Pennylucks say three is plenty for anybody.' },
  { id: 'mw_string', name: 'Ball of Kite String', kind: 'slotDie', die: 6, slots: ['check', 'defense'], price: 5, text: 'Unwind a length: add d6 to a check or Defense roll. Everything goes better tied down. Used up.' },
  { id: 'mw_top', name: 'Spinning Top', kind: 'slotDie', die: 6, slots: ['damage'], price: 5, text: 'Wind it, throw it, duck: add d6 to a Damage roll. Used up.' },
  { id: 'mw_barometer', name: 'Pocket Barometer', kind: 'slotDie', die: 4, slots: ['check'], price: 3, text: 'Tap the glass: add d4 to a check. It is nearly always right, and smug about it. Used up.' },
  { id: 'mw_oilskin', name: 'Oilskin Coat', kind: 'gear', slot: 'body', bonus: { maxHp: 3 }, price: 14, text: '+3 max health. Yellow, stiff and absolutely waterproof, apart from the collar.' },
  { id: 'mw_gloves', name: 'Kite-Flyer’s Gloves', kind: 'gear', slot: 'hands', bonus: { atk: 1 }, price: 15, text: '+1 Attack. Leather palms worn smooth by a thousand strings.' },
  { id: 'mw_wellingtons', name: 'Wellingtons', kind: 'gear', slot: 'feet', bonus: { dex: 1, def: 1 }, price: 16, text: '+1 Dexterity, +1 Defense. Green, sturdy, and good in any puddle.' },
  { id: 'mw_cap', name: 'Windproof Cap', kind: 'gear', slot: 'head', bonus: { def: 1, cha: 1 }, price: 12, text: '+1 Defense, +1 Charisma. It has ear-flaps that tie under the chin, and looks better than it sounds.' },
  { id: 'mw_lastcork', name: 'Hobb’s Last Cork', kind: 'gear', slot: 'trinket', bonus: { wis: 1, def: 1 }, price: 0, text: '+1 Wisdom, +1 Defense. The giant’s last cork, which he gave away. If you hold it to your ear you can hear a very small, very gentle breeze.', magical: true },
]

export const BOTTLEDWIND_CONTENT: ContentPack = { abilities, heroes, enemies, items }
