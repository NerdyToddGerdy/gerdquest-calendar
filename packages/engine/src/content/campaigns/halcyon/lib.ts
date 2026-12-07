// Small builders that keep the year's ~290 pages readable.
import { toISO } from '../../../engine/calendar'
import type { Day, Effect, Option, Scene, Step, Trait } from '../../../engine/types'
import { act, lineBand as band, step, week as weekOf, type Line, type PageSpec } from '../../authoring'

export { act, boon, dmg, heal, levelUp, step, virtue } from '../../authoring'
export { buff as bonus, curse as malfunction, gold as cr, poison as infected } from '../../authoring'
export type { PageSpec } from '../../authoring'
type Six = [PageSpec, PageSpec, PageSpec, PageSpec, PageSpec, PageSpec]

/**
 * One calendar week of 2023: Monday–Friday pages plus a Saturday/Sunday page.
 * `month`/`day` is the Monday; every page's date is computed from it.
 */
export const week = (month: number, day: number, pages: Six): Day[] => weekOf(toISO(2023, month, day), pages)

// ---------- Effects ----------
export const give = (id: string, qty?: number): Effect => ({ type: 'item', id, ...(qty ? { qty } : {}) })
export const parts = (n: number): Effect => ({ type: 'ship', parts: n })
export const repair = (n: number): Effect => ({ type: 'ship', repair: n })
export const travel = (rations = 1): Effect => ({ type: 'travel', rations })
export const cured: Effect = { type: 'condition', poisoned: false, cursed: false }

// ---------- Options & steps ----------
type Outcome = Line

/** A two-band check: below `dc` fails, `dc` or more succeeds. */
export function chk(label: string, trait: Trait, tags: string[], fail: Outcome, pass: Outcome, dc = 11): Option {
  return { label, check: { trait, tags }, bands: [band(fail, { max: dc - 1 }), band(pass, { min: dc })] }
}

/** A three-band check: below `dc` fails, `dc`…`dc+4` is partial, `dc+5`+ is a great success. */
export function chk3(label: string, trait: Trait, tags: string[], fail: Outcome, mid: Outcome, great: Outcome, dc = 11): Option {
  return {
    label,
    check: { trait, tags },
    bands: [band(fail, { max: dc - 1 }), band(mid, { min: dc, max: dc + 4 }), band(great, { min: dc + 5 })],
  }
}

// ---------- Pages ----------
export function page(id: string, title: string, scene: Scene, text: string, steps: Step[], extra: Partial<PageSpec> = {}): PageSpec {
  return { id, title, scene, text, steps, ...extra }
}

interface FightSpec {
  enemies: string[]
  rounds: number
  intro: string
  winText: string
  loseText: string
  win?: Effect[]
  lose?: Effect[]
}

/** A ground fight (optionally after some steps). */
export function fight(id: string, title: string, scene: Scene, text: string, f: FightSpec, steps: Step[] = [], extra: Partial<PageSpec> = {}): PageSpec {
  return {
    id,
    title,
    scene,
    text,
    note: `Fight for up to ${f.rounds} rounds.`,
    steps,
    combat: { ...f, win: f.win ?? [], lose: f.lose ?? [] },
    ...extra,
  }
}

interface DogfightSpec {
  craft: string[]
  rounds: number
  intro: string
  winText: string
  loseText: string
  win?: Effect[]
  lose?: Effect[]
}

/** A ship-to-ship fight (optionally after some steps). */
export function dogfight(id: string, title: string, text: string, f: DogfightSpec, steps: Step[] = [], extra: Partial<PageSpec> = {}): PageSpec {
  return {
    id,
    title,
    scene: 'space',
    text,
    note: `Dogfight for up to ${f.rounds} volleys.`,
    steps,
    dogfight: { ...f, win: f.win ?? [], lose: f.lose ?? [] },
    ...extra,
  }
}

/** A weekend Rest stop, with optional shop/dock and an optional story step. */
export function haven(id: string, title: string, scene: Scene, text: string, extra: Partial<PageSpec> = {}): PageSpec {
  return {
    id,
    title,
    scene,
    text,
    note: extra.note ?? 'Rest and resupply. The weekly lottery is open.',
    rest: true,
    steps: extra.steps ?? [step(undefined, act('Stand down for the weekend', 'The crew sleeps in shifts. Nobody shoots at anybody.'))],
    ...extra,
  }
}
