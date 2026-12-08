// The owner's analytics report as data: one structure that both the text report
// and `--json` (read by the Textual viewer, tools/analytics-tui) are made from.
// Pure, so it can be tested without AWS.
import { campaignRows, type CampaignRow } from './campaign-report.js';
import { heroRows, type HeroRow, type Roster } from './hero-report.js';

export interface DayRow {
  date: string;
  active: number;
  started: number;
  finished: number;
  pages: number;
  signedIn: number;
}

export interface ReportData {
  table: string;
  stage: string;
  days: number;
  /** Oldest first. Dates are UTC days. */
  daily: DayRow[];
  /** Every counter summed over the days, keyed as stored (`event#detail…`). */
  totals: Record<string, number>;
  campaigns: CampaignRow[];
  heroes: HeroRow[];
}

const sum = (prefix: string, c: Map<string, number>) => [...c].filter(([k]) => k.startsWith(prefix)).reduce((a, [, n]) => a + n, 0);

export function dayRow(date: string, c: Map<string, number>): DayRow {
  return {
    date,
    active: sum('visit#', c),
    started: sum('campaign_started#', c),
    finished: sum('campaign_finished#', c),
    pages: sum('page_completed#', c),
    signedIn: sum('signed_in#', c),
  };
}

/** `perDay` maps each date (oldest first) to its counters. */
export function buildReport(meta: { table: string; stage: string }, perDay: Map<string, Map<string, number>>, roster: Roster[]): ReportData {
  const total = new Map<string, number>();
  for (const c of perDay.values()) for (const [k, n] of c) total.set(k, (total.get(k) ?? 0) + n);
  return {
    ...meta,
    days: perDay.size,
    daily: [...perDay].map(([date, c]) => dayRow(date, c)),
    totals: Object.fromEntries([...total].sort(([a], [b]) => a.localeCompare(b))),
    campaigns: campaignRows(total),
    heroes: heroRows(total, roster),
  };
}
