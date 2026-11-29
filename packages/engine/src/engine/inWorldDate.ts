// In-world date labels, rendered from a campaign's `calendar` data.
import type { Campaign } from './types'

const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'
  return `${n}${suffix}`
}

/** The in-world date under the real date for page `index` (default: "Firstfrost N+1"). */
export function inWorldDate(c: Pick<Campaign, 'calendar' | 'pages'>, index: number): string {
  const cal = c.calendar
  if (!cal) return `Firstfrost ${index + 1}`
  switch (cal.kind) {
    case 'doors':
      return cal.last && index >= c.pages.length - 1 ? cal.last : `The ${ordinal(index + 1)} door`
    case 'count':
      return `${cal.prefix} ${cal.start + index}`
    case 'months': {
      const p = c.pages[index]
      if (!p?.month || !p.day) return `${cal.months[0]} ${index + 1}`
      const m = cal.months[p.month - 1] ?? `Month ${p.month}`
      const span = p.span ?? 1
      return span > 1 ? `${m} ${p.day}–${p.day + span - 1}` : `${m} ${p.day}`
    }
  }
}
