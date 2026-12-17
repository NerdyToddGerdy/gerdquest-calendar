import type { RankEvent } from '../../rank/RankContext'

/** "+12 XP (1.2x)" for a page; "Gold seal: +25 XP (5 campaigns)" for a gold day. */
export function xpText(e: RankEvent): string | null {
  if (e.kind === 'page') {
    const mult = Math.round(e.multiplier * 100) / 100
    return `+${e.xp} XP${mult > 1 ? ` (${mult}x)` : ''}`
  }
  if (e.kind === 'gold') return `Gold seal: +${e.xp} XP (${e.campaigns} campaigns)`
  return null
}
