// Messages between the play-test panel and its worker (see playtest.worker.ts).
import type { Action } from '@questender/engine/state'
import type { DayImage, Trait } from '@questender/engine/types'

export type ToWorker =
  | { type: 'start'; pack: Record<string, unknown>; seed: number; heroId?: string }
  | { type: 'act'; action: Action }
  | { type: 'roll' }
  | { type: 'next' }

export interface PlayView {
  index: number
  total: number
  title: string
  text: string
  image?: DayImage
  hero: { name: string; hp: number; glint: number; level: number } | null
  steps: { title?: string; chosen: number | null; result: string | null; options: { index: number; label: string; check?: Trait; shown: boolean; open: boolean }[] }[]
  /** The rolls waiting to be confirmed, described. */
  pending: string[]
  fight: { won: boolean; done: boolean; started?: false; foes: string[] } | null
  needsRest: boolean
  canAdvance: boolean
  finished: boolean
  log: string[]
  /** Names of the campaign's achievements this run has earned. */
  earned: string[]
  heroes: { id: string; name: string }[]
}

export type FromWorker = { type: 'view'; view: PlayView } | { type: 'error'; message: string }
