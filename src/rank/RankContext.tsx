// Avatar Rank for the UI: the record, its computed status, what just happened
// (XP, seals, gold, rank-ups) and the player's settings. App provides it;
// components read it with useRank(). The record lives in Progress.rank, so it
// is saved and synced with the rest of the desk's progress.
import { createContext, useContext } from 'react'
import type { ISODate } from '@questender/engine/calendar'
import type { CardState, RankRecord, RankStatus } from '@questender/engine/rank'

export type RankEvent =
  /** A page just completed: its XP, at what multiplier, and whether it was sealed on its day. */
  | { id: string; kind: 'page'; slot: string; campaignId: string; page: number; xp: number; multiplier: number; sealed: boolean }
  /** Every active campaign sealed today. */
  | { id: string; kind: 'gold'; day: ISODate; xp: number; campaigns: number }
  /** The avatar reached new ranks (one reveal for the highest; the unlocks of each). */
  | { id: string; kind: 'rankUp'; ranks: number[] }

export interface RankApi {
  record: RankRecord
  status: RankStatus
  today: ISODate
  /** Not yet shown; dismiss each once shown. */
  events: RankEvent[]
  dismiss(id: string): void
  setGoldSealDesign(id: string): void
  setFrame(id: string | null): void
  /** Close the welcome screen for back-levelled players. */
  markWelcomed(): void
  /** Account-wide holiday pause; returns an error to show, or null. */
  pauseUntil(until: ISODate): string | null
  endPause(): void
  pauseSlot(slot: string, until: ISODate): string | null
  endSlotPause(slot: string): void
  saveCard(card: CardState): void
  /** The share card editor. */
  shareOpen: boolean
  openShare(): void
  closeShare(): void
}

export const RankContext = createContext<RankApi | null>(null)

export function useRank(): RankApi | null {
  return useContext(RankContext)
}
