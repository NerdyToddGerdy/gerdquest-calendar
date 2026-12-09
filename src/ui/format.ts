/** A signed number for stats and bonuses: "+2", "+0", "−1" (a true minus sign, not a hyphen). */
export const formatSigned = (n: number): string => (n >= 0 ? `+${n}` : `−${-n}`)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * A short date range for narrow screens: "Mar 14–15", "Mar 31 – Apr 1",
 * "Dec 31, 2026 – Jan 1, 2027". The year is left out when the whole range is in
 * `currentYear` (otherwise it is appended, or shown on both ends across years).
 */
export function formatCompactSpan(first: string, last: string, currentYear: number): string {
  const [ya, ma, da] = first.split('-').map(Number)
  const [yb, mb, db] = last.split('-').map(Number)
  const year = (y: number) => (y === currentYear ? '' : `, ${y}`)
  if (first === last) return `${MONTHS[ma - 1]} ${da}${year(ya)}`
  if (ya !== yb) return `${MONTHS[ma - 1]} ${da}, ${ya} – ${MONTHS[mb - 1]} ${db}, ${yb}`
  if (ma === mb) return `${MONTHS[ma - 1]} ${da}–${db}${year(ya)}`
  return `${MONTHS[ma - 1]} ${da} – ${MONTHS[mb - 1]} ${db}${year(ya)}`
}

/** One vocabulary for hero stats on every screen: full words, sentence case. */
export const STAT_LABEL = { hp: 'Health', atk: 'Attack', def: 'Defense', dmg: 'Damage' } as const

/** The six traits keep their three-letter forms (STR, DEX…); `title` on the abbreviation spells it out. */
export const TRAIT_ABBR = (t: string): string => t.toUpperCase()

/** "Once per rest", "Twice per day", "3 uses per rest": how often an ability can be used. */
export function usesPerLabel(total: number, per: string): string {
  const n = total === 1 ? 'Once' : total === 2 ? 'Twice' : `${total} times`
  return `${n} per ${per}`
}
