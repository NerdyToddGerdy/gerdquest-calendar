// Shared page-writing helpers for every campaign: effects, options and steps,
// and the page builders the draft-style campaigns use. Campaign `build.ts` /
// `lib.ts` files re-export these and add only what is their own.
import type { Band, Day, Effect, Option, Scene, Step, Trait } from '../../engine/types'

export type Draft = Omit<Day, 'id' | 'month' | 'day' | 'span'> & { wk?: boolean }

/** Text, or text plus effects. */
export type Outcome = string | [string, Effect[]]

export const band = (o: Outcome, range: Pick<Band, 'min' | 'max'>): Band =>
  typeof o === 'string' ? { ...range, text: o } : { ...range, text: o[0], effects: o[1] }

/** Text, or text followed by its effects as further elements. */
export type Line = string | [string, ...Effect[]]

export const lineBand = (o: Line, range: Pick<Band, 'min' | 'max'>): Band =>
  typeof o === 'string' ? { ...range, text: o } : { ...range, text: o[0], effects: o.slice(1) as Effect[] }

// ---------- effects ----------
export const dmg = (amount: number): Effect => ({ type: 'damage', amount })
export const heal = (amount: number): Effect => ({ type: 'heal', amount })
export const gold = (amount: number): Effect => ({ type: 'glint', amount })
export const virtue = (amount: number): Effect => ({ type: 'virtue', amount })
export const item = (id: string, qty = 1): Effect => ({ type: 'item', id, qty })
export const buff = (stat: Extract<Effect, { type: 'pageBonus' }>['stat'], amount: number): Effect => ({ type: 'pageBonus', stat, amount })
export const travel = (rations: number): Effect => ({ type: 'travel', rations })
export const curse: Effect = { type: 'condition', cursed: true }
export const poison: Effect = { type: 'condition', poisoned: true }
export const levelUp: Effect = { type: 'levelUp' }
export const boon: Effect = { type: 'boon' }

// ---------- options & steps ----------
/** A d20 + trait check with two outcomes: below `dc` fails. */
export function check(label: string, trait: Trait, tags: string[] | undefined, fail: Outcome, pass: Outcome, dc = 11): Option {
  return { label, check: { trait, tags }, bands: [band(fail, { max: dc - 1 }), band(pass, { min: dc })] }
}

/** A check with three outcomes: below `dc` fails, `great`+ excels. */
export function check3(label: string, trait: Trait, tags: string[] | undefined, fail: Outcome, pass: Outcome, best: Outcome, dc = 10, great = 15): Option {
  return {
    label,
    check: { trait, tags },
    bands: [band(fail, { max: dc - 1 }), band(pass, { min: dc, max: great - 1 }), band(best, { min: great })],
  }
}

/** An option with no roll, effects as trailing arguments (the key is left out when there are none). */
export function act(label: string, result: string, ...effects: Effect[]): Option {
  return effects.length ? { label, result, effects } : { label, result }
}

/** A step: one option = do it; several = pick one (the title is left out when undefined). */
export const step = (title: string | undefined, ...options: Option[]): Step => (title ? { title, options } : { options })

/** An option with no roll. */
export const plain = (label: string, result: string, effects?: Effect[]): Option => ({ label, result, effects })

/** A step you must do. */
export const task = (title: string | undefined, option: Option): Step => ({ title, options: [option] })

/** A step where you pick one option (labels get A), B), … ). */
export function pick(title: string | undefined, ...options: Option[]): Step {
  return { title, options: options.map((o, i) => ({ ...o, label: `${'ABCDEF'[i]}) ${o.label}` })) }
}

// ---------- pages ----------
type Extra = Partial<Omit<Draft, 'title' | 'scene' | 'text'>>

export const page = (title: string, scene: Scene, text: string, steps: Step[], extra: Extra = {}): Draft => ({ title, scene, text, steps, ...extra })

/** A combat page. Steps (if any) come first. */
export function fight(
  title: string,
  scene: Scene,
  text: string,
  enemies: string[],
  rounds: number,
  intro: string,
  win: Outcome,
  lose: Outcome,
  extra: Extra = {},
): Draft {
  const [winText, winFx] = typeof win === 'string' ? [win, undefined] : win
  const [loseText, loseFx] = typeof lose === 'string' ? [lose, [dmg(1)]] : lose
  return { title, scene, text, steps: [], ...extra, combat: { enemies, rounds, intro, winText, loseText, win: winFx, lose: loseFx } }
}

/** A solo boss fight (Stun rule: it can only fall in the final round). */
export const boss = (title: string, scene: Scene, text: string, enemy: string, rounds: number, intro: string, win: Outcome, lose: Outcome, extra: Extra = {}): Draft =>
  fight(title, scene, text, [enemy], rounds, intro, win, lose, {
    note: 'A single foe: it can only be destroyed in the final round. A strong hit before then Stuns it, so it can’t hurt you that round.',
    ...extra,
  })

/** A weekend haven: a Rest, usually a market, sometimes followers or a level-up. */
export function haven(
  title: string,
  scene: Scene,
  text: string,
  opts: { shop?: { id: string; price: number }[]; hires?: string[]; steps?: Step[]; level?: string; icons?: Draft['icons']; note?: string } = {},
): Draft {
  const steps = [...(opts.steps ?? [])]
  if (opts.level) steps.push(task('Take stock', plain('Look back on how far you’ve come', opts.level, [levelUp])))
  return {
    title,
    scene,
    text,
    steps,
    rest: true,
    wk: true,
    note: opts.note ?? (opts.level ? 'Rest, level up, and resupply.' : 'Rest and resupply.'),
    ...(opts.shop || opts.hires ? { shop: { items: opts.shop ?? [], hires: opts.hires } } : {}),
    ...(opts.icons ? { icons: opts.icons } : {}),
  }
}

/** Mark any draft as the weekend (Sat/Sun) page. */
export const weekend = (d: Draft): Draft => ({ ...d, wk: true })
