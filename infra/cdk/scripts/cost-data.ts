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
  /** Highest first, this month; services under a cent both months are left out. */
  services: { service: string; monthToDate: number; lastMonth: number }[];
  /** This month by `stage` tag; null when the tag isn't active (every cost is untagged). */
  stages: { stage: string; monthToDate: number }[] | null;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** `today` is the UTC date the report is for (YYYY-MM-DD). */
export function buildCostReport(
  input: { today: string; currency: string; days: CostDay[]; forecast: number | null; budget: CostReport['budget']; fetchedAt: string },
): CostReport {
  const month = input.today.slice(0, 7);
  const services = new Map<string, { monthToDate: number; lastMonth: number }>();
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
      const s = services.get(service) ?? { monthToDate: 0, lastMonth: 0 };
      if (thisMonth) s.monthToDate += g.amount;
      else s.lastMonth += g.amount;
      services.set(service, s);
      if (thisMonth) {
        // Cost Explorer writes a tag group as "stage$prod", and "stage$" when untagged.
        const stage = tag?.split('$')[1] || 'untagged';
        stages.set(stage, (stages.get(stage) ?? 0) + g.amount);
      }
    }
    if (thisMonth) monthToDate += total;
    else lastMonth += total;
    daily.push({ date: day.date, amount: round(total) });
  }

  const stageRows = [...stages].map(([stage, n]) => ({ stage, monthToDate: round(n) })).sort((a, b) => b.monthToDate - a.monthToDate);
  return {
    fetchedAt: input.fetchedAt,
    currency: input.currency,
    monthToDate: round(monthToDate),
    forecast: input.forecast === null ? null : round(input.forecast),
    lastMonth: round(lastMonth),
    budget: input.budget,
    daily,
    services: [...services]
      .map(([service, s]) => ({ service, monthToDate: round(s.monthToDate), lastMonth: round(s.lastMonth) }))
      .filter((s) => s.monthToDate >= 0.01 || s.lastMonth >= 0.01)
      .sort((a, b) => b.monthToDate - a.monthToDate || b.lastMonth - a.lastMonth),
    stages: stageRows.some((s) => s.stage !== 'untagged') ? stageRows : null,
  };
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
