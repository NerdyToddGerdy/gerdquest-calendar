// Letters Before the Thaw: original heroes, abilities, items and enemies for the
// February campaign. Winter post-riders, sealing wax, valentines and the last
// hard frost are public folklore; every character, place and creature below is
// original to GerdQuest Calendar.
import type { AbilityDef, ContentPack, EnemyDef, HeroDef, ItemDef } from '../../../engine/types'

const abilities: AbilityDef[] = [
  // Pip Fenwick: Post-Rider
  { id: 'lt_ab_longmiles', name: 'Long Miles', kind: 'passive', bonus: 2, tags: ['travel', 'physical'], text: '+2 to riding, hauling, and getting somewhere before dark.' },
  { id: 'lt_ab_gallop', name: 'Brisk Gallop', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['attack', 'check'], text: 'Twice per Rest: a burst of speed. Add d6 to an Attack roll or a check.' },
  { id: 'lt_ab_coldhands', name: 'Cold Hands, Warm Heart', kind: 'addDie', per: 'rest', uses: 1, die: 10, slots: ['damage'], text: 'Once per Rest: numb fingers and a stubborn temper. Add d10 to a Damage roll.' },
  { id: 'lt_ab_sparehorse', name: 'Spare Horse', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: there is always another horse at the next stable. Reroll any d20.' },
  { id: 'lt_ab_lastmile', name: 'Last Mile', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 2, text: 'Once per Rest: the last mile is always the easiest. Recover d6+2 health.' },

  // Odalys Marrow: Sled-Dog Teamster
  { id: 'lt_ab_trailsense', name: 'Trail Sense', kind: 'passive', bonus: 2, tags: ['perception', 'travel'], text: '+2 to tracking, reading snow, and knowing which way is home.' },
  { id: 'lt_ab_whistle', name: 'Whistle the Team', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['attack'], text: 'Twice per Rest: four dogs arrive at once. Add d6 to an Attack roll.' },
  { id: 'lt_ab_mush', name: 'Mush!', kind: 'addDie', per: 'rest', uses: 2, die: 8, slots: ['damage'], text: 'Twice per Rest: a shout, a lurch, a great deal of snow. Add d8 to a Damage roll.' },
  { id: 'lt_ab_pat', name: 'Pat on the Head', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 2, text: 'Once per Rest: a warm dog is a medicine. Recover d6+2 health.' },
  { id: 'lt_ab_leadpick', name: 'Lead Dog’s Pick', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: the lead dog takes the other path. Reroll any d20.' },

  // Wendell Thimble: Seal-Maker
  { id: 'lt_ab_finehand', name: 'Fine Hand', kind: 'passive', bonus: 2, tags: ['lore', 'social'], text: '+2 to letters, locks, small print and anything that needs a steady hand and a kind word.' },
  { id: 'lt_ab_hotwax', name: 'Hot Wax', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['defense', 'check'], text: 'Twice per Rest: a drip in just the right place. Add d6 to a Defense roll or a check.' },
  { id: 'lt_ab_stamp', name: 'Stamp of Approval', kind: 'addDie', per: 'rest', uses: 1, die: 8, slots: ['attack', 'damage'], text: 'Once per Rest: the heavy brass seal, swung like a hammer. Add d8 to an Attack or Damage roll.' },
  { id: 'lt_ab_pressshut', name: 'Press It Shut', kind: 'reroll', per: 'page', uses: 1, text: 'Once per page: seal it and start again. Reroll any d20.' },
  { id: 'lt_ab_kiss', name: 'Sealed with a Kiss', kind: 'heal', per: 'rest', uses: 1, die: 8, bonus: 1, text: 'Once per Rest: a fond word on the back of the envelope. Recover d8+1 health.' },

  // Ione Vesper: Lamplighter
  { id: 'lt_ab_steadylight', name: 'Steady Light', kind: 'passive', bonus: 2, tags: ['perception', 'lore'], text: '+2 to noticing, searching, and reading by a bad light.' },
  { id: 'lt_ab_spark', name: 'Spark', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['damage'], text: 'Twice per Rest: a flick of the lamp-pole. Add d6 to a Damage roll.' },
  { id: 'lt_ab_lanternward', name: 'Lantern Ward', kind: 'addDie', per: 'rest', uses: 2, die: 6, slots: ['defense', 'check'], text: 'Twice per Rest: a circle of light holds the dark back. Add d6 to a Defense roll or a check.' },
  { id: 'lt_ab_warmglow', name: 'Warm Glow', kind: 'heal', per: 'rest', uses: 1, die: 6, bonus: 2, text: 'Once per Rest: sit by your own lamp a moment. Recover d6+2 health.' },
  { id: 'lt_ab_burnbright', name: 'Burn Bright', kind: 'addDie', per: 'rest', uses: 1, die: 10, slots: ['damage'], text: 'Once per Rest: the whole flame at once. Add d10 to a Damage roll.' },
]

const heroes: HeroDef[] = [
  {
    id: 'lt_pip',
    name: 'Pip Fenwick',
    title: 'Post-Rider',
    blurb: 'Pip has ridden the winter post along the valley since the first snow, and knows every stable, every gate and every dog on the route by name. The dogs know Pip too, mostly because of the pockets.',
    color: '#b8463a',
    traits: { str: 1, dex: 3, con: 2, int: 0, wis: 1, cha: 0 },
    maxHp: 12,
    atk: 2,
    def: 1,
    dmgDie: 8,
    weapon: 'Riding crop and bag-strap',
    glint: 3,
    abilities: ['lt_ab_longmiles', 'lt_ab_gallop', 'lt_ab_coldhands'],
    levels: {
      2: { maxHp: 4, def: 1, traits: { con: 1 }, ability: 'lt_ab_sparehorse' },
      3: { maxHp: 3, atk: 1, traits: { dex: 1 }, ability: 'lt_ab_lastmile' },
    },
  },
  {
    id: 'lt_odalys',
    name: 'Odalys Marrow',
    title: 'Sled-Dog Teamster',
    blurb: 'Odalys drives four dogs and one opinion along the high road. The dogs have opinions too, but they keep them to themselves, apart from the lead dog, who has made hers very clear.',
    color: '#3a5a7a',
    traits: { str: 3, dex: 1, con: 2, int: -1, wis: 2, cha: 0 },
    maxHp: 13,
    atk: 2,
    def: 1,
    dmgDie: 8,
    weapon: 'Driving whip and sled-brake',
    glint: 3,
    abilities: ['lt_ab_trailsense', 'lt_ab_whistle', 'lt_ab_mush'],
    levels: {
      2: { maxHp: 4, def: 1, traits: { wis: 1 }, ability: 'lt_ab_pat' },
      3: { maxHp: 3, atk: 1, traits: { str: 1 }, ability: 'lt_ab_leadpick' },
    },
  },
  {
    id: 'lt_wendell',
    name: 'Wendell Thimble',
    title: 'Seal-Maker',
    blurb: 'Wendell makes the wax seals that close the valley’s letters and can tell, from the way one is pressed, how much the writer meant it. He has never once read a letter he wasn’t given. He has wanted to.',
    color: '#9a2f3f',
    traits: { str: -1, dex: 1, con: 1, int: 2, wis: 1, cha: 3 },
    maxHp: 11,
    atk: 1,
    def: 2,
    dmgDie: 8,
    weapon: 'Brass seal-stamp',
    glint: 5,
    abilities: ['lt_ab_finehand', 'lt_ab_hotwax', 'lt_ab_stamp'],
    levels: {
      2: { maxHp: 3, atk: 1, traits: { cha: 1 }, ability: 'lt_ab_pressshut' },
      3: { maxHp: 3, def: 1, traits: { int: 1 }, ability: 'lt_ab_kiss' },
    },
  },
  {
    id: 'lt_ione',
    name: 'Ione Vesper',
    title: 'Lamplighter',
    blurb: 'Ione walks the Candlewood every dusk with a lit pole and a pocketful of wicks, and has never once been lost in it. She admits the wood has, on occasion, been a little lost in her.',
    color: '#c8902e',
    traits: { str: 0, dex: 1, con: 1, int: 2, wis: 3, cha: 1 },
    maxHp: 11,
    atk: 1,
    def: 2,
    dmgDie: 8,
    weapon: 'Lamp-pole',
    glint: 4,
    abilities: ['lt_ab_steadylight', 'lt_ab_spark', 'lt_ab_lanternward'],
    levels: {
      2: { maxHp: 3, def: 1, traits: { wis: 1 }, ability: 'lt_ab_warmglow' },
      3: { maxHp: 4, atk: 1, traits: { con: 1 }, ability: 'lt_ab_burnbright' },
    },
  },
]

const enemies: EnemyDef[] = [
  { id: 'lt_frostsprite', name: 'Frost Sprite', ac: 11, toughness: 3, hits: 11, dmg: 1, text: 'A glittering scrap of cold, no bigger than a sparrow, that lives in puddles and thinks everything warm is its business.' },
  { id: 'lt_envmoth', name: 'Envelope Moth', ac: 12, toughness: 3, hits: 11, dmg: 1, text: 'A pale paper-winged moth that eats the corners of unsent letters. It is very quiet about it.' },
  { id: 'lt_driftwolf', name: 'Drift Wolf', ac: 11, toughness: 5, hits: 11, dmg: 2, text: 'A hound of packed snow with coal for eyes, one of the Hoar Stag’s hunting pack. It melts a little when it growls.' },
  { id: 'lt_snowman', name: 'Hushing Snowman', ac: 10, toughness: 4, hits: 10, dmg: 1, text: 'A snowman who holds one mittened finger to its lips. It does not want anything said, written or sung.' },
  { id: 'lt_chimneycrow', name: 'Chimney Crow', ac: 11, toughness: 4, hits: 11, dmg: 2, text: 'A sooty crow that steals anything shiny, folded or wax-sealed, and hides it somewhere very high up.' },
  // Bosses
  { id: 'lt_frostwarden', name: 'The Frost-Warden of the Mill', ac: 12, toughness: 6, hits: 12, dmg: 3, text: 'A towering figure of millrace ice, with a paddle for an arm and a lantern frozen in its chest. It has kept the mill still for so long it has forgotten why.' },
  { id: 'lt_hoarstag', name: 'The Hoar Stag', ac: 13, toughness: 7, hits: 14, dmg: 4, text: 'A great white stag whose antlers are branches of hoarfrost. The wolves of snow run at its heel, and the road goes silent where it walks.' },
  { id: 'lt_closingkeeper', name: 'The Closing Keeper', ac: 14, toughness: 8, hits: 17, dmg: 6, text: 'An old iron gatekeeper, half statue, half winter, who closes the pass every year. This year he has been told to close it early, and he is taking the order very seriously.' },
  { id: 'lt_undelivered', name: 'The Undelivered', ac: 15, toughness: 10, hits: 19, dmg: 8, text: 'A thin figure in a long coat sewn from unsent envelopes, rustling with every word nobody said. It is lonely, it is very old, and it would like the valley to keep still and quiet forever.' },
]

const items: ItemDef[] = [
  { id: 'lt_soup', name: 'Hot Pea Soup', kind: 'heal', die: 6, bonus: 3, price: 6, text: 'Recover d6+3 health. Thick enough to stand a spoon in. Not usable during combat rounds.' },
  { id: 'lt_honeycake', name: 'Spiced Honey-Cake', kind: 'pageBonus', stat: 'atk', amount: 1, price: 4, text: '+1 Attack for the rest of today. Wrapped in a paper heart.' },
  { id: 'lt_seal', name: 'Spare Wax Seal', kind: 'slotDie', die: 6, slots: ['check', 'defense'], price: 5, text: 'Press it down: add d6 to a check or Defense roll. A letter shut properly stays shut. Used up.' },
  { id: 'lt_candle', name: 'Candle-Stub', kind: 'slotDie', die: 6, slots: ['damage'], price: 5, text: 'Flick the flame: add d6 to a Damage roll. Light in the dark has weight. Used up.' },
  { id: 'lt_cloak', name: 'Post-Rider’s Cloak', kind: 'gear', slot: 'body', bonus: { maxHp: 3 }, price: 14, text: '+3 max health. Oilcloth, deep pockets, and a hood that stays up.' },
  { id: 'lt_cuffs', name: 'Fur-Cuff Mittens', kind: 'gear', slot: 'hands', bonus: { atk: 1 }, price: 15, text: '+1 Attack. Warm enough that your fingers remember what they are for.' },
  { id: 'lt_spikes', name: 'Spiked Boots', kind: 'gear', slot: 'feet', bonus: { dex: 1, def: 1 }, price: 16, text: '+1 Dexterity, +1 Defense. Little iron teeth that bite the ice.' },
  { id: 'lt_hat', name: 'Wool Hat', kind: 'gear', slot: 'head', bonus: { def: 1, cha: 1 }, price: 12, text: '+1 Defense, +1 Charisma. It has a pompom, which nobody has ever been able to argue with.' },
  { id: 'lt_clapper', name: 'Thaw-Bell Clapper', kind: 'gear', slot: 'trinket', bonus: { wis: 1, def: 1 }, price: 0, text: '+1 Wisdom, +1 Defense. A bright brass clapper from the thaw-bell. It hums faintly whenever someone, somewhere, is about to say something kind.', magical: true },
  { id: 'lt_leapstamp', name: 'Leap-Day Stamp', kind: 'gear', slot: 'trinket', bonus: { cha: 1, wis: 1 }, price: 0, text: '+1 Charisma, +1 Wisdom. A postmark dated the 29th, which only comes round when the calendar has a day to lend.', magical: true },
]

export const THAW_CONTENT: ContentPack = { abilities, heroes, enemies, items }
