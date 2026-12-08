// Daters: turn undated pages into dated ones.
//
// - `datePages` walks the real calendar for draft-style year campaigns.
// - `dateMonth` gives a seasonal campaign one page per day of its month.
// - `week` / `days` stamp dates on pages written week by week.
import { addDays, parseISO, weekday } from '../../engine/calendar'
import type { Day } from '../../engine/types'
import type { Draft } from './toolkit'

const undate = (draft: Draft): Omit<Draft, 'wk'> => {
  const { wk: _wk, ...rest } = draft
  void _wk
  return rest
}

export interface YearDating {
  /** Page id prefix: pages are `${prefix}-${n}`. */
  prefix: string
  /** The campaign's name, for error messages. */
  name: string
  /** The year the pages are dated against. */
  year: number
  /** The first page number (default 1). */
  firstId?: number
  /** A Saturday that covers only itself (the year's last day). */
  lastDay?: string
}

/**
 * Give each draft its date. Pages run day by day from `start`; a Saturday page
 * covers Saturday + Sunday (except `lastDay`). Throws (so every test fails
 * loudly) if a draft lands in the wrong month, or a weekend draft (`wk`)
 * misses a Saturday.
 */
export function datePages(start: string, months: [number, Draft[]][], o: YearDating): Day[] {
  const out: Day[] = []
  let d = start
  let n = o.firstId ?? 1
  for (const [month, drafts] of months) {
    for (const draft of drafts) {
      const { year, month: m, day } = parseISO(d)
      const sat = weekday(d) === 6
      if (year !== o.year || m !== month) throw new Error(`${o.name}: "${draft.title}" lands on ${d}, not in month ${month}`)
      if (sat !== !!draft.wk) throw new Error(`${o.name}: "${draft.title}" lands on ${d}; weekend pages must fall on Saturdays and only there`)
      const span = sat && d !== o.lastDay ? 2 : 1
      out.push({ ...undate(draft), id: `${o.prefix}-${n++}`, month: m, day, ...(span === 2 ? { span } : {}) })
      d = addDays(d, span)
    }
  }
  return out
}

export interface MonthDating {
  prefix: string
  name: string
  month: number
  /** Pages in the month, one per day from the 1st. */
  days: number
  /** The last draft is a leap-day page: it carries no date and falls on the 29th. */
  leapPage?: boolean
}

/** One page per day of a seasonal campaign's month, from the 1st. */
export function dateMonth(drafts: Draft[], o: MonthDating): Day[] {
  const want = o.days + (o.leapPage ? 1 : 0)
  if (drafts.length !== want) throw new Error(`${o.name} needs ${o.days} pages${o.leapPage ? ' and a leap-day page' : ''}, got ${drafts.length}`)
  return drafts.map((d, i) =>
    i < o.days ? { ...undate(d), id: `${o.prefix}-${i + 1}`, month: o.month, day: i + 1 } : { ...undate(d), id: `${o.prefix}-${i + 1}` },
  )
}

/** A page before its date is stamped on. */
export type PageSpec = Omit<Day, 'month' | 'day' | 'span'>

const stamp = (p: PageSpec, iso: string, span?: number): Day => {
  const { month, day } = parseISO(iso)
  return span ? { ...p, month, day, span } : { ...p, month, day }
}

/** Six pages: Monday … Friday, then the Saturday/Sunday weekend page. `monday` is 'YYYY-MM-DD'. */
export function week(monday: string, pages: PageSpec[]): Day[] {
  if (pages.length !== 6) throw new Error(`week ${monday} needs 6 pages, got ${pages.length}`)
  return pages.map((p, i) => (i < 5 ? stamp(p, addDays(monday, i)) : stamp(p, addDays(monday, 5), 2)))
}

/** Consecutive single-day pages from `first`. */
export function days(first: string, pages: PageSpec[]): Day[] {
  return pages.map((p, i) => stamp(p, addDays(first, i)))
}
