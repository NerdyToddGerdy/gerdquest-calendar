// Which locked keepsakes are within reach. Keepsakes lists show those, and fold
// the rest into one "more to find" tile: rewards from campaigns not started yet
// and rank rewards past the next two ranks.
import { unlocksAt } from '@questender/engine/rank'

/** The next two ranks above `rank` that bring something more than a badge number. */
export function nextRanks(rank: number): number[] {
  const out: number[] = []
  for (let n = rank + 1; out.length < 2 && n <= rank + 60; n++) if (unlocksAt(n).some((u) => !u.id.endsWith('-badge'))) out.push(n)
  return out
}

export function nearCosmetic(c: { campaignId: string | null; achievement?: string; rank?: number }, started: string[], rank: number): boolean {
  if (c.rank !== undefined) return c.rank <= Math.max(...nextRanks(rank))
  if (c.campaignId) return started.includes(c.campaignId)
  return true
}

export function splitLocked<T>(items: T[], near: (t: T) => boolean): { near: T[]; far: T[] } {
  return { near: items.filter(near), far: items.filter((t) => !near(t)) }
}
