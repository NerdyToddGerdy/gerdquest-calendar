// The Stopped Year: original heroes, abilities, items and enemies for the
// January campaign. New Year's customs (midnight bells, first-footing,
// wassailing, the year's first full moon) are public folklore; every
// character, place and creature below is original to GerdQuest Calendar.
import type { AbilityDef, ContentPack, EnemyDef, HeroDef, ItemDef } from '../../../engine/types'

const abilities: AbilityDef[] = [
  // Dunstan Ash — Chimney Sweep
  { id: 'jy_ab_updown', name: 'Up and Down', kind: 'passive', bonus: 2, tags: ['physical', 'travel'], text: '+2 to climbing, hauling, and squeezing through places nobody else would fit.' },
  { id: 'jy_ab_brushsweep', name: 'Brush Sweep', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['attack'], text: 'Twice per Rest: a wide swing of the brush-pole. Add d6 to an Attack roll.' },
  { id: 'jy_ab_chimneyfire', name: 'Chimney Fire', kind: 'addDie', per: 'rest', uses: 1, die: 10, slots: ['damage'], text: 'Once per Rest: a faceful of hot soot. Add d10 to a Damage roll.' },
  { id: 'jy_ab_sootygrin', name: 'Sooty Grin', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 2, text: 'Once per Rest: shake it off and grin. Recover d6+2 health.' },
  { id: 'jy_ab_luckysweep', name: 'Lucky Sweep', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: it’s lucky to shake a sweep’s hand, so shake your own. Reroll any d20.' },

  // Hesper Quill — Clockwright
  { id: 'jy_ab_finework', name: 'Fine Work', kind: 'passive', bonus: 2, tags: ['lore', 'lockpick'], text: '+2 to mechanisms, locks, puzzles and anything with a gear in it.' },
  { id: 'jy_ab_springtrap', name: 'Spring Trap', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['defense', 'check'], text: 'Twice per Rest: a coiled spring, let go at the right moment. Add d6 to a Defense roll or a check.' },
  { id: 'jy_ab_spanner', name: 'Spanner Swing', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['damage'], text: 'Twice per Rest: add d6 to a Damage roll.' },
  { id: 'jy_ab_windback', name: 'Wind It Back', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: a quarter-turn back on the moment. Reroll any d20.' },
  { id: 'jy_ab_overwound', name: 'Overwound', kind: 'addDie', per: 'rest', uses: 1, die: 8, slots: ['attack', 'damage'], text: 'Once per Rest: everything at once, wound too tight. Add d8 to an Attack or Damage roll.' },

  // Merry Applegarth — Wassailer
  { id: 'jy_ab_wassailsong', name: 'Wassail Song', kind: 'passive', bonus: 2, tags: ['social', 'perception'], text: '+2 to singing, persuading, cheering a crowd and listening hard.' },
  { id: 'jy_ab_mulled', name: 'Mulled Cup', kind: 'heal', per: 'rest', uses: 2, die: 8, bonus: 1, text: 'Twice per Rest: something hot and spiced from the jug. Recover d8+1 health.' },
  { id: 'jy_ab_rousing', name: 'Rousing Verse', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['attack', 'check'], text: 'Twice per Rest: a verse everyone knows the chorus to. Add d6 to an Attack roll or a check.' },
  { id: 'jy_ab_goodhealth', name: 'Good Health!', kind: 'addDie', per: 'page', uses: 1, die: 4, slots: ['check', 'defense'], text: 'Once per page: raise a cup. Add d4 to a check or Defense roll.' },
  { id: 'jy_ab_stamp', name: 'Stamp and Shout', kind: 'addDie', per: 'rest', uses: 1, die: 10, slots: ['damage'], text: 'Once per Rest: the loudest part of the wassail, aimed at something. Add d10 to a Damage roll.' },

  // Wenna Starling — Almanac Keeper
  { id: 'jy_ab_almanac', name: 'It’s in the Almanac', kind: 'passive', bonus: 2, tags: ['lore', 'travel'], text: '+2 to weather, stars, roads, old customs and knowing what comes next.' },
  { id: 'jy_ab_forecast', name: 'Forecast', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['defense', 'check'], text: 'Twice per Rest: you saw this coming. Add d6 to a Defense roll or a check.' },
  { id: 'jy_ab_fallingstar', name: 'Falling Star', kind: 'addDie', per: 'rest', uses: 2, die: 8, slots: ['damage'], text: 'Twice per Rest: a spark from the star chart. Add d8 to a Damage roll.' },
  { id: 'jy_ab_foretold', name: 'Foretold', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: “That’s not how it goes.” Reroll any d20.' },
  { id: 'jy_ab_moonlight', name: 'Moonlight', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 2, text: 'Once per Rest: sit in the moonlight a moment. Recover d6+2 health.' },
]

const heroes: HeroDef[] = [
  {
    id: 'jy_dunstan',
    name: 'Dunstan Ash',
    title: 'Chimney Sweep',
    blurb: 'Dunstan has swept every chimney in Tickwell, most of them twice, and is covered in soot by nine in the morning whatever he does. He has carried the coal for the first-footer since he was six.',
    color: '#4a4a52',
    traits: { str: 3, dex: 1, con: 2, int: -1, wis: 1, cha: 0 },
    maxHp: 13,
    atk: 2,
    def: 1,
    dmgDie: 8,
    weapon: 'Sweep’s brush-pole',
    glint: 3,
    abilities: ['jy_ab_updown', 'jy_ab_brushsweep', 'jy_ab_chimneyfire'],
    levels: {
      2: { maxHp: 4, def: 1, traits: { con: 1 }, ability: 'jy_ab_sootygrin' },
      3: { maxHp: 3, atk: 1, traits: { str: 1 }, ability: 'jy_ab_luckysweep' },
    },
  },
  {
    id: 'jy_hesper',
    name: 'Hesper Quill',
    title: 'Clockwright',
    blurb: 'Hesper is apprentice to Tickwell’s clockmaker and can hear a gear slipping from across the street. She was halfway up Old Tolly’s ladder when it struck thirteen, and she has not stopped thinking about it since.',
    color: '#c08a2e',
    traits: { str: 0, dex: 2, con: 1, int: 3, wis: 0, cha: 0 },
    maxHp: 11,
    atk: 2,
    def: 2,
    dmgDie: 8,
    weapon: 'Clockwright’s spanner',
    glint: 4,
    abilities: ['jy_ab_finework', 'jy_ab_springtrap', 'jy_ab_spanner'],
    levels: {
      2: { maxHp: 3, atk: 1, traits: { dex: 1 }, ability: 'jy_ab_windback' },
      3: { maxHp: 3, def: 1, traits: { int: 1 }, ability: 'jy_ab_overwound' },
    },
  },
  {
    id: 'jy_merry',
    name: 'Merry Applegarth',
    title: 'Wassailer',
    blurb: 'Merry leads the orchard wassail up the valley every January and has a voice that wakes trees. Her cider jug has never once run dry, and she would rather you didn’t ask how.',
    color: '#b8463a',
    traits: { str: 0, dex: 0, con: 1, int: 0, wis: 2, cha: 3 },
    maxHp: 11,
    atk: 1,
    def: 2,
    dmgDie: 8,
    weapon: 'Blackthorn wassail stick',
    glint: 5,
    abilities: ['jy_ab_wassailsong', 'jy_ab_mulled', 'jy_ab_rousing'],
    levels: {
      2: { maxHp: 3, atk: 1, traits: { cha: 1 }, ability: 'jy_ab_goodhealth' },
      3: { maxHp: 3, def: 1, traits: { con: 1 }, ability: 'jy_ab_stamp' },
    },
  },
  {
    id: 'jy_wenna',
    name: 'Wenna Starling',
    title: 'Almanac Keeper',
    blurb: 'Wenna writes the valley’s almanac by candlelight and has never once been wrong about the weather. She says so herself. She knows every star by name and most of them by temper.',
    color: '#3a5aa8',
    traits: { str: -1, dex: 1, con: 1, int: 2, wis: 3, cha: 0 },
    maxHp: 11,
    atk: 1,
    def: 2,
    dmgDie: 8,
    weapon: 'Star-chart staff',
    glint: 4,
    abilities: ['jy_ab_almanac', 'jy_ab_forecast', 'jy_ab_fallingstar'],
    levels: {
      2: { maxHp: 3, def: 1, traits: { wis: 1 }, ability: 'jy_ab_foretold' },
      3: { maxHp: 4, atk: 1, traits: { con: 1 }, ability: 'jy_ab_moonlight' },
    },
  },
]

const enemies: EnemyDef[] = [
  { id: 'jy_stalehour', name: 'Stale Hour', ac: 10, toughness: 4, hits: 10, dmg: 1, text: 'A grey wisp that plays one moment of last year over and over. It is a pleasant moment, but it will not stop.' },
  { id: 'jy_tickimp', name: 'Tick-Imp', ac: 11, toughness: 3, hits: 11, dmg: 1, text: 'A gremlin the size of a mouse that lives in clockworks and eats oil, small gears and everyone’s patience.' },
  { id: 'jy_frostmoth', name: 'Frost Moth', ac: 12, toughness: 3, hits: 11, dmg: 1, text: 'A moth with wings of hoarfrost. It drinks lamplight and leaves you standing in the dark.' },
  { id: 'jy_hollowhound', name: 'Hollow Hound', ac: 11, toughness: 5, hits: 11, dmg: 2, text: 'One of the Wolf Moon’s pale pack: a hound of moonlight and cold with nothing inside it but the howl.' },
  { id: 'jy_keptday', name: 'Kept Day', ac: 11, toughness: 4, hits: 11, dmg: 2, text: 'A day of last year that got out of its jar. It insists, loudly, that it is still the middle of June.' },
  { id: 'jy_unfinished', name: 'Unfinished Thing', ac: 10, toughness: 5, hits: 11, dmg: 2, text: 'Something half-made from last year’s plans: a scarf with no end, a shed with no roof. It is furious about it.' },
  // Bosses
  { id: 'jy_watchman', name: 'The Unwound Watchman', ac: 12, toughness: 6, hits: 12, dmg: 3, text: 'Tickwell’s clockwork night-watchman, brass and lantern-eyed, stuck walking last year’s final round. “Midnight, and all’s well,” he says, again and again.' },
  { id: 'jy_wolfmoon', name: 'The Wolf Moon', ac: 13, toughness: 7, hits: 14, dmg: 4, text: 'A great white wolf that swallowed the light of the year’s first full moon. Its breath is frost, and its eyes are the moon.' },
  { id: 'jy_doorwarden', name: 'The Doorwarden of Two Faces', ac: 14, toughness: 8, hits: 17, dmg: 6, text: 'A gatekeeper of old stone with one face looking back and one looking forward. The two faces have not agreed on anything in a long time.' },
  { id: 'jy_lingering', name: 'The Lingering Year', ac: 15, toughness: 10, hits: 19, dmg: 8, text: 'An old traveller in a coat of three hundred and sixty-five pockets, one for every day she lived. Last year was a good one. She would very much like to stay.' },
]

const items: ItemDef[] = [
  { id: 'jy_bread', name: 'First-footer’s Bread', kind: 'heal', die: 4, bonus: 3, price: 5, text: 'Recover d4+3 health. So that nobody in the house goes hungry this year. Not usable during combat rounds.' },
  { id: 'jy_cider', name: 'Mulled Cider', kind: 'heal', die: 8, bonus: 3, price: 9, text: 'Recover d8+3 health. Cloves, apples, and something warmer. Not usable during combat rounds.' },
  { id: 'jy_cake', name: 'Slice of Twelfth Cake', kind: 'pageBonus', stat: 'atk', amount: 1, price: 4, text: '+1 Attack for the rest of today. If yours has the bean in it, you’re king for the day.' },
  { id: 'jy_coal', name: 'Lump of Coal', kind: 'slotDie', die: 6, slots: ['damage'], price: 5, text: 'Throw it: add d6 to a Damage roll. So that the house stays warm. Used up.' },
  { id: 'jy_salt', name: 'Pinch of Salt', kind: 'slotDie', die: 6, slots: ['check', 'defense'], price: 5, text: 'Over your left shoulder: add d6 to a check or Defense roll. So that the year has flavour. Used up.' },
  { id: 'jy_muffler', name: 'Long Wool Muffler', kind: 'gear', slot: 'body', bonus: { maxHp: 3 }, price: 14, text: '+3 max health. Wound round three times and still trailing.' },
  { id: 'jy_gloves', name: 'Clockwright’s Gloves', kind: 'gear', slot: 'hands', bonus: { atk: 1 }, price: 15, text: '+1 Attack. Fingerless, for the fiddly bits.' },
  { id: 'jy_pattens', name: 'Iron Pattens', kind: 'gear', slot: 'feet', bonus: { dex: 1, def: 1 }, price: 16, text: '+1 Dexterity, +1 Defense. Iron rings under your boots that bite the ice.' },
  { id: 'jy_furcap', name: 'Fur-lined Cap', kind: 'gear', slot: 'head', bonus: { def: 1, cha: 1 }, price: 12, text: '+1 Defense, +1 Charisma. The flaps come down over your ears, which everyone agrees is a good look.' },
  { id: 'jy_tooth', name: 'Tooth of the Year-Wheel', kind: 'gear', slot: 'trinket', bonus: { wis: 1, def: 1 }, price: 0, text: '+1 Wisdom, +1 Defense. A spare brass tooth from Old Tolly’s year-wheel. It ticks very faintly, one tick a day.', magical: true },
]

export const NEWYEAR_CONTENT: ContentPack = { abilities, heroes, enemies, items }
