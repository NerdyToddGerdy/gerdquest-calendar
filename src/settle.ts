// What the desk records and announces after each change: days played,
// achievements, tokens and Avatar Rank. Pure; Game.tsx applies the result.
import type { ISODate } from '@questender/engine/calendar'
import { achievementDef, newlyEarned } from '@questender/engine/achievements'
import type { Progress } from '@questender/engine/progress'
import { recordAchievements, syncProgress } from '@questender/engine/progress'
import { campaignEntry } from '@questender/engine/campaign'
import type { ToastItem } from './ui/Toasts'
import { avatarName, borderName } from './ui/tokenNames'
import type { DeskSlot } from './ui/Desk'
import { goldXp, recordCompletions } from '@questender/engine/rank'
import { localDay, serverNow } from './rank/clock'
import { runPages } from './rank/runPages'
import type { RankEvent } from './rank/RankContext'

/**
 * Fold the campaigns' days, achievements and token unlocks into the progress
 * record. Pure: returns the settled record plus a notice for everything newly
 * earned. `next` is the same object when there is nothing to record.
 */
export function settleProgress(progress: Progress, slots: DeskSlot[], today: ISODate): { next: Progress; fresh: ToastItem[]; rank: RankEvent[] } {
  const states = slots.map((s) => s.state)
  // Avatar Rank first: newly completed pages are stamped now (server time), and
  // rank unlocks it grants (rims, tokens, looks) are folded in by syncProgress.
  const recorded = recordCompletions(progress.rank, runPages(slots), serverNow(), localDay)
  const ranked = recorded.record === progress.rank ? progress : { ...progress, rank: recorded.record }
  const synced = syncProgress(ranked, states, today)
  const earned = newlyEarned({ states, progress: synced, today })
  // Earning an achievement can unlock a token, border or look, so settle again once it's recorded.
  const next = earned.length ? syncProgress(recordAchievements(synced, earned, today), states, today) : synced
  const fresh: ToastItem[] = earned.map((id) => ({ id: `a-${id}`, title: achievementDef(id)!.name, text: achievementDef(id)!.text, label: 'Achievement earned' }))
  for (const a of next.avatars) if (!progress.avatars.some((x) => x.id === a.id)) fresh.push({ id: `t-${a.id}`, title: avatarName(a.id), text: 'A new token for your corner of the desk. Pick it in Keepsakes, from your token at the top right.', label: 'New token' })
  for (const b of next.borders) if (!progress.borders.some((x) => x.id === b.id)) fresh.push({ id: `b-${b.id}`, title: borderName(b.id), text: 'A new border for your token. Pick it in Keepsakes, from your token at the top right.', label: 'New border' })
  return { next, fresh, rank: rankEvents(recorded) }
}

/** A campaign's title, or its id when the catalog doesn't know it (yet). */
export function titleOf(campaignId: string): string {
  try {
    return campaignEntry(campaignId).title
  } catch {
    return campaignId
  }
}

/** What the player is shown for newly recorded pages: XP per page, a gold seal, rank-ups. */
function rankEvents(r: ReturnType<typeof recordCompletions>): RankEvent[] {
  const out: RankEvent[] = r.pages.map((p) => ({
    id: `xp-${p.completion.slot}-${p.completion.page}`,
    kind: 'page',
    slot: p.completion.slot,
    campaignId: p.completion.campaignId,
    page: p.completion.page,
    xp: p.xp,
    multiplier: p.multiplier,
    sealed: p.completion.day !== null && p.completion.day >= p.completion.date && p.completion.day <= p.completion.end,
  }))
  if (r.gold) out.push({ id: `gold-${r.gold.day}-${r.gold.campaigns}`, kind: 'gold', day: r.gold.day, xp: goldXp(r.gold), campaigns: r.gold.campaigns })
  if (r.ranksGained.length) out.push({ id: `rank-${r.ranksGained.join('-')}`, kind: 'rankUp', ranks: r.ranksGained })
  return out
}
