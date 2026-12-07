// Compact authoring helpers for Brightwatch's year pages.
//
// Pages are written without dates; `week()` stamps Mon–Fri plus a Sat/Sun
// weekend page (span 2) onto them from the Monday's date, so a month file is
// just a list of weeks.
import type { Band, Day, Effect, HiddenIcon, Option, Scene, Step, Trait } from '../../../../engine/types'
import { lineBand as band, type Line, type PageSpec } from '../../../authoring'

export { act, buff, curse, days, dmg, heal, poison, step, travel, week } from '../../../authoring'
export { boon as BOON, gold as gl, item as itm, levelUp as LEVEL, virtue as vir } from '../../../authoring'
export type { PageSpec } from '../../../authoring'

/** An outcome: plain text, or [text, ...effects]. */
export type Outcome = Line

/**
 * A d20 check. Below `dc` → `fail`; `dc`+ → `pass`; optional `great` from `greatAt`.
 */
export function chk(label: string, trait: Trait, tags: string[], dc: number, fail: Outcome, pass: Outcome, great?: [number, Outcome]): Option {
  const bands: Band[] = [band(fail, { max: dc - 1 })]
  if (great) {
    bands.push(band(pass, { min: dc, max: great[0] - 1 }), band(great[1], { min: great[0] }))
  } else {
    bands.push(band(pass, { min: dc }))
  }
  return { label, check: { trait, tags }, bands }
}

// ---------- combat ----------

export function fight(
  enemies: string[],
  rounds: number,
  intro: string,
  winText: string,
  loseText: string,
  win: Effect[] = [],
  lose: Effect[] = [],
): NonNullable<Day['combat']> {
  return { enemies, rounds, intro, winText, loseText, win, lose }
}

// ---------- page builders ----------

interface Extra {
  note?: string
  combat?: Day['combat']
  shop?: Day['shop']
  rest?: boolean
  icons?: HiddenIcon[]
  anyOrder?: boolean
}

export function pg(id: string, title: string, scene: Scene, text: string, steps: Step[], extra: Extra = {}): PageSpec {
  return { id, title, scene, text, steps, ...extra }
}

/** A combat page: optional lead-in steps, then the fight. */
export function battle(id: string, title: string, scene: Scene, text: string, combat: NonNullable<Day['combat']>, steps: Step[] = [], extra: Extra = {}): PageSpec {
  return { id, title, scene, text, steps, combat, note: extra.note ?? `Fight for up to ${combat.rounds} rounds.`, ...extra }
}

/** A weekend page with a Rest and a market (the Sunday lottery comes from the rules). */
export function weekend(
  id: string,
  title: string,
  scene: Scene,
  text: string,
  steps: Step[],
  market: { id: string; price: number }[],
  extra: Omit<Extra, 'shop'> & { hires?: string[] } = {},
): PageSpec {
  const { hires, ...rest } = extra
  return { id, title, scene, text, steps, rest: true, ...rest, shop: hires ? { items: market, hires } : { items: market } }
}

export const loot = (x: number, y: number): HiddenIcon => ({ kind: 'loot', x, y })
export const purse = (x: number, y: number): HiddenIcon => ({ kind: 'pickpocket', x, y })
