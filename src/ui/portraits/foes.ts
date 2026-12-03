// Portraits for every enemy and enemy craft (#162). Bosses keep their
// hand-made specs in specs.ts (or an imported image, see art.ts); every other
// foe is drawn from a few rules that read its name and description: wolves are
// beasts, wraiths are ghosts, raiders are people with blades, and so on. The
// colours come from the name, so a foe always looks the same and two foes of
// one kind still differ. Tiny, so it ships in the main bundle: no per-enemy art
// to download.
import { craftDef, enemy, hasContent } from '@questender/engine/content'
import type { CreatureShape, CreatureSpec, FigureSpec, Headwear, PortraitSpec, Prop } from './spec'
import { PORTRAITS } from './specs'

const SKINS = ['#f0c9a6', '#e8b896', '#d3a07a', '#b9875e', '#8f5c3c', '#5e3a24']
const HAIRS = ['#1f1a17', '#5a3a22', '#8a3f1e', '#d8b46a', '#a9a49c', '#e6e2da']
// Muted bodies and brighter accents, picked from by the name's hash.
const BODIES = ['#5a5e64', '#6a4a2c', '#3f5f6a', '#4f6a3a', '#7a6a5a', '#4a3a5a', '#8a6a3a', '#2f4a5a', '#6a3a3a', '#9aa8b4']
const ACCENTS = ['#c9a45a', '#9fc4d6', '#d9a15b', '#a78bd0', '#8fe3d0', '#e8d07a', '#c86a4a', '#cfe88a']
const EYES = ['#ffd88a', '#e8f4ff', '#cfe88a', '#ff8a6a', '#bfe6ff', '#f5e6a8']

/** A small stable hash of a string. */
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
const pick = <T,>(list: readonly T[], h: number, salt: number): T => list[(h >>> salt) % list.length]

const has = (text: string, words: string) => new RegExp(`\\b(${words})(e?s)?\\b`, 'i').test(text)

/** Creature shapes, first match wins (checked against the name, then the description). */
const SHAPES: [string, CreatureShape, { wings?: boolean; body?: string }?][] = [
  ['swarm|flock|horde|host', 'host'],
  ['crab|snapper', 'crab'],
  ['wyrm|wyrmling', 'serpent', { wings: true }],
  ['eel|serpent|snake|leech|gator|lizard|crawler', 'serpent'],
  ['crow|gull|petrel|roc|harpy|shrike|owl|raven|hawk|kite|moth|ray', 'bird', { wings: true }],
  ['wolf|hound|jackal|boar|bear|cat|ram|rat|fox|werefox|packrunner|spider|stag|beast|mite|imp|gremlin', 'beast'],
  ['drone|unit|turret|machine|engine', 'machine'],
  ['clockwork|sentinel|statue|golem|toy|footman|gear|snowman|bellwarden|guardian|construct|automaton', 'construct'],
  ['bramble|moss|spore|root|briar|vine|weaver|thorn|mossling|sporecap|topiary', 'plant'],
  ['fog|mist|hush|smoke|cloud', 'fog'],
  ['wisp|wight|wraith|shade|spirit|ghost|revenant|phantom|echo|copy|sprite|hour|day|thing|light|jaw|jelly|hushling|horror|shard', 'ghost'],
]

/** People: their prop, build and headwear from what they are. */
const PEOPLE: [string, Partial<Pick<FigureSpec, 'build' | 'prop' | 'head' | 'shield' | 'scale'>>][] = [
  ['giant|troll', { build: 'broad', prop: 'maul', scale: 1.15 }],
  ['archer|bow', { build: 'slim', prop: 'bow', head: 'hood' }],
  ['gunner|marine|trooper|rifle|navy', { build: 'armored', prop: 'rifle', head: 'helmet' }],
  ['knight|vanguard', { build: 'armored', prop: 'sword', head: 'helm', shield: true }],
  ['duelist|sellsword|blade', { build: 'slim', prop: 'sword', head: 'hat' }],
  ['captain|lieutenant|overseer|privateer|corsair', { build: 'broad', prop: 'sword', head: 'tricorn' }],
  ['spear|spearline|pike|halberd|warden|guard|gatekeeper', { build: 'armored', prop: 'halberd', head: 'helm' }],
  ['monk|acolyte|cultist|zealot|sister|chorister|priest|stargazer|hermit', { build: 'robed', prop: 'staff', head: 'hood' }],
  ['drummer', { build: 'broad', prop: 'mace', head: 'cap' }],
  ['houndmaster|ganger|press', { build: 'broad', prop: 'whip', head: 'cap' }],
  ['enforcer|bruiser|thug|repo|agent|elite|bravo', { build: 'broad', prop: 'baton', head: 'cap' }],
  ['quarryman|scrapper|cutter|dockhand|farmhand|hand', { build: 'broad', prop: 'hammer', head: 'cap' }],
  ['bandit|raider|reaver|cutpurse|looter|smuggler|highwayman|saboteur|scout|boarder|wrecker|walker', { build: 'slim', prop: 'dagger', head: 'bandana' }],
  ['goblin|bogling|waxling', { build: 'slim', prop: 'dagger', head: 'none', scale: 0.85 }],
]

/** Undead people: drawn pale and see-through. */
const UNDEAD = 'drowned|risen|wight|becalmed|bloomed|unlit|voiceless|hollow|rime'

function creature(shape: CreatureShape, h: number, extra: { wings?: boolean } = {}): CreatureSpec {
  return { kind: 'creature', shape, body: pick(BODIES, h, 0), accent: pick(ACCENTS, h, 5), eye: pick(EYES, h, 11), ...extra }
}

/** A drawn portrait for a foe from its name and description. */
export function foeSpecFrom(name: string, text: string): PortraitSpec {
  const h = hash(name)
  // Made things first: a "Clockwork Warden" is clockwork, not a guard.
  if (has(name, 'clockwork|drone|unit|turret|automaton|golem|statue')) return creature(has(name, 'drone|unit|turret') ? 'machine' : 'construct', h)
  for (const source of [name, text]) {
    for (const [words, look] of PEOPLE) {
      if (source !== name) break // people are named for what they are; descriptions mislead
      if (!has(name, words)) continue
      return person(name, h, look)
    }
    for (const [words, shape, extra] of SHAPES) if (has(source, words)) return creature(shape, h, extra)
  }
  return person(name, h, { build: 'slim', prop: 'dagger', head: 'hood' })
}

function person(name: string, h: number, look: Partial<FigureSpec>): FigureSpec {
  const undead = has(name, UNDEAD)
  const head: Headwear = look.head ?? 'none'
  const prop: Prop = look.prop ?? 'dagger'
  return {
    kind: 'figure',
    build: look.build ?? 'slim',
    skin: undead ? '#b9c6c8' : pick(SKINS, h, 0),
    hair: pick(HAIRS, h, 3),
    hairStyle: pick(['short', 'long', 'cropped', 'wild', 'bald'] as const, h, 7),
    beard: (h & 1) === 1 && look.build !== 'robed',
    outfit: pick(BODIES, h, 9),
    trim: pick(ACCENTS, h, 13),
    head,
    prop,
    ...(look.shield ? { shield: true } : {}),
    ...(look.scale ? { scale: look.scale } : {}),
    ...(undead ? { ghost: '#9fd8e8' } : {}),
  }
}

/** Every enemy craft (ship battles, so far only in space) is a starship, coloured from its name. */
function craftSpec(name: string): CreatureSpec {
  return creature('starship', hash(name))
}

/**
 * The portrait to draw for a hero, enemy or enemy craft: its hand-made spec if
 * it has one, otherwise one built from its name. Undefined for unknown ids.
 */
export function portraitSpec(id: string): PortraitSpec | undefined {
  if (PORTRAITS[id]) return PORTRAITS[id]
  if (hasContent('enemies', id)) {
    const d = enemy(id)
    return foeSpecFrom(d.name, d.text)
  }
  if (hasContent('craft', id)) return craftSpec(craftDef(id).name)
  return undefined
}
