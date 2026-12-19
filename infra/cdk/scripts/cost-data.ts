// The owner's AWS cost report as data (`npm run costs -- --json`, read by the
// Costs tab of tools/analytics-tui). Pure, so it can be tested without AWS:
// cost-report.ts fetches, this tallies.
//
// Spend is account-wide: dev and prod share one AWS account. The split by
// stage needs the `stage` cost allocation tag turned on in Billing (README).

/** One Cost Explorer result row: a day, and its groups (service, and stage tag when grouped by it). */
export interface CostDay {
  date: string;
  groups: { keys: string[]; amount: number }[];
}

export interface CostReport {
  fetchedAt: string;
  currency: string;
  /** This calendar month so far (UTC), and what AWS forecasts for all of it (null early in a month). */
  monthToDate: number;
  forecast: number | null;
  lastMonth: number;
  /** The account's monthly budget (alerts at $1, $5, $10), if it could be read. */
  budget: { name: string; limit: number } | null;
  /** Oldest first: every day from the start of last month to yesterday or today. */
  daily: { date: string; amount: number }[];
  /**
   * Highest first, this month; services under a cent both months are left out.
   * `byStage` and `lastMonthByStage` split each month by the `stage` tag
   * (keys from `stageColumns`; a stage with nothing is absent).
   */
  services: { service: string; monthToDate: number; lastMonth: number; byStage: Record<string, number>; lastMonthByStage: Record<string, number> }[];
  /**
   * The stage columns to show, both months together: dev, prod, any other
   * stage, then "untagged" when some cost has no stage tag. Costs that can't be
   * tagged (Route 53 hosted zones, Cost Explorer itself) are always untagged,
   * and so is everything while the tag isn't active in Billing.
   */
  stageColumns: string[];
  /** Every service together, per stage column, for each month. */
  stageTotals: { monthToDate: Record<string, number>; lastMonth: Record<string, number> };
  /** This month by `stage` tag; null when the tag isn't active (every cost is untagged). */
  stages: { stage: string; monthToDate: number }[] | null;
  /**
   * What a whole month costs at the current rate, so a change shows in full at
   * once (AWS's forecast only moves the days left in the month). Monthly
   * charges, which land on the 1st (Route 53 hosted zones), count once; the
   * rest is a daily rate times the other days of this month. `atLast7Days`
   * averages the last 7 complete days (never today, never a 1st), and
   * `atLatestDay` uses the latest of them, which reacts fastest to a change.
   * One-off charges (a domain's yearly renewal) are left out. Null with no
   * complete day to go on.
   */
  fullMonth: { atLast7Days: number; atLatestDay: number; monthlyCharges: number; daysInMonth: number } | null;
}

/** Yearly or one-off charges: not part of a month's running cost. */
const ONE_OFF_SERVICES = new Set(['Amazon Registrar']);

const round = (n: number) => Math.round(n * 100) / 100;

/** `today` is the UTC date the report is for (YYYY-MM-DD). */
export function buildCostReport(
  input: { today: string; currency: string; days: CostDay[]; forecast: number | null; budget: CostReport['budget']; fetchedAt: string },
): CostReport {
  const month = input.today.slice(0, 7);
  const services = new Map<string, { monthToDate: number; lastMonth: number; byStage: Map<string, number>; lastMonthByStage: Map<string, number> }>();
  const lastStages = new Map<string, number>();
  const stages = new Map<string, number>();
  const daily: CostReport['daily'] = [];
  let monthToDate = 0;
  let lastMonth = 0;

  for (const day of input.days) {
    const thisMonth = day.date.startsWith(month);
    let total = 0;
    for (const g of day.groups) {
      total += g.amount;
      const [service, tag] = g.keys;
      // Cost Explorer writes a tag group as "stage$prod", and "stage$" when untagged.
      const stage = tag?.split('$')[1] || 'untagged';
      const s = services.get(service) ?? { monthToDate: 0, lastMonth: 0, byStage: new Map(), lastMonthByStage: new Map() };
      const split = thisMonth ? s.byStage : s.lastMonthByStage;
      split.set(stage, (split.get(stage) ?? 0) + g.amount);
      if (thisMonth) s.monthToDate += g.amount;
      else s.lastMonth += g.amount;
      services.set(service, s);
      const sums = thisMonth ? stages : lastStages;
      sums.set(stage, (sums.get(stage) ?? 0) + g.amount);
    }
    if (thisMonth) monthToDate += total;
    else lastMonth += total;
    daily.push({ date: day.date, amount: round(total) });
  }

  const stageRows = [...stages].map(([stage, n]) => ({ stage, monthToDate: round(n) })).sort((a, b) => b.monthToDate - a.monthToDate);
  const stageColumns = orderStages([...new Set([...stages.keys(), ...lastStages.keys()])].filter((k) => round(stages.get(k) ?? 0) !== 0 || round(lastStages.get(k) ?? 0) !== 0));
  const cents = (m: Map<string, number>) => Object.fromEntries([...m].map(([k, n]) => [k, round(n)]).filter(([, n]) => n !== 0));
  return {
    fetchedAt: input.fetchedAt,
    currency: input.currency,
    monthToDate: round(monthToDate),
    forecast: input.forecast === null ? null : round(input.forecast),
    lastMonth: round(lastMonth),
    budget: input.budget,
    daily,
    services: [...services]
      .map(([service, s]) => ({ service, monthToDate: round(s.monthToDate), lastMonth: round(s.lastMonth), byStage: cents(s.byStage), lastMonthByStage: cents(s.lastMonthByStage) }))
      .filter((s) => s.monthToDate >= 0.01 || s.lastMonth >= 0.01)
      .sort((a, b) => b.monthToDate - a.monthToDate || b.lastMonth - a.lastMonth),
    stages: stageRows.some((s) => s.stage !== 'untagged') ? stageRows : null,
    stageColumns,
    stageTotals: { monthToDate: cents(stages), lastMonth: cents(lastStages) },
    fullMonth: fullMonthAtRate(input.today, input.days),
  };
}

function fullMonthAtRate(today: string, days: CostDay[]): CostReport['fullMonth'] {
  const running = (d: CostDay) => d.groups.reduce((n, g) => (ONE_OFF_SERVICES.has(g.keys[0]) ? n : n + g.amount), 0);
  const rateDays = days.filter((d) => d.date < today && !d.date.endsWith('-01')).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  if (!rateDays.length) return null;
  const week = rateDays.reduce((n, d) => n + running(d), 0) / rateDays.length;
  const latest = running(rateDays[0]);
  // The 1st holds the month's charges plus a day's use: take the day's use (at the week's rate) back out.
  const month = today.slice(0, 7);
  const first = days.find((d) => d.date === `${month}-01`) ?? days.find((d) => d.date === `${startOfLastMonth(today).slice(0, 7)}-01`);
  const monthlyCharges = first ? Math.max(0, running(first) - week) : 0;
  const [y, m] = today.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { atLast7Days: round(monthlyCharges + week * daysInMonth), atLatestDay: round(monthlyCharges + latest * daysInMonth), monthlyCharges: round(monthlyCharges), daysInMonth };
}

/** dev, then prod, then any other stage by name, and "untagged" last. */
function orderStages(stages: string[]): string[] {
  const rank = (s: string) => (s === 'dev' ? 0 : s === 'prod' ? 1 : s === 'untagged' ? 3 : 2);
  return [...stages].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** The first day of the month before `today`'s (YYYY-MM-DD). */
export function startOfLastMonth(today: string): string {
  const [y, m] = today.split('-').map(Number);
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
}

/** The first day of the month after `today`'s. */
export function startOfNextMonth(today: string): string {
  const [y, m] = today.split('-').map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

/** The day after `date`. */
export function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}
