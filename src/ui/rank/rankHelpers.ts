// Pure helpers shared by the rank screens (kept apart from the components).
import type { Progress } from '@questender/engine/progress'
import { RANK_UNLOCKS, sealDesigns, unlocksAt, type RankStatus, type RankUnlock } from '@questender/engine/rank'

/** "Rank 7, 40 XP to rank 8". */
export function rankLabel(s: RankStatus): string {
  const left = Math.max(1, Math.ceil(s.next - s.xp))
  return `Rank ${s.rank}, ${left} XP to rank ${s.rank + 1}`
}

/** What a screen can change on the desk beyond the rank record (token and looks live in Progress). */
export interface Wearer {
  token?: Progress['token']
  lookChoice?: Progress['lookChoice']
  onToken?: (t: Progress['token']) => void
  onLook?: (category: string, id: string | null) => void
}

/** Every unlock to list: the table through rank 25, then a few more milestones. */
export function listedUnlocks(): RankUnlock[] {
  const more = [30, 35, 40].flatMap((n) => unlocksAt(n)).filter((u) => !u.id.endsWith('-badge'))
  return [...RANK_UNLOCKS, ...more].sort((a, b) => a.rank - b.rank)
}

/** What a set of new ranks unlocked, without the plain number badges. */
export function unlocksOfRanks(ranks: number[]): RankUnlock[] {
  return ranks.flatMap((n) => unlocksAt(n)).filter((u) => !u.id.endsWith('-badge'))
}

/** The classic gold seal is everyone's; listed first so a player can switch back. */
export const CLASSIC_SEAL: RankUnlock = { id: sealDesigns()[0]!.id, rank: 1, kind: 'sealDesign', name: sealDesigns()[0]!.name }
