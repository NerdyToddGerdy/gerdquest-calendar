// The owner's AWS spend (#cost monitor): this month so far, the forecast, the
// budget, last month, by service and by stage. Read with your own AWS sign-in.
//
//   aws sso login --profile gerdquest-dev
//   npm run costs                    # from the repo root
//   npm run costs -- --json          # for the Costs tab of `npm run analytics:tui`
//   npm run costs -- --fresh         # ignore the cache
//
// Cost Explorer charges $0.01 per request, and this makes two. So a result is
// kept for 6 hours (`--max-age-hours`) in ~/.cache/gerdquest/costs.json, and
// AWS only updates its cost data a few times a day anyway. Budgets are free to read.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { BudgetsClient, DescribeBudgetsCommand } from '@aws-sdk/client-budgets';
import { CostExplorerClient, GetCostAndUsageCommand, GetCostForecastCommand, type ResultByTime } from '@aws-sdk/client-cost-explorer';
import { STSClient, GetCallerIdentityCommand } from '@aws-sdk/client-sts';
import { cli, die } from './cli.js';
import { buildCostReport, nextDay, startOfLastMonth, startOfNextMonth, type CostDay, type CostReport } from './cost-data.js';

const { opt, flag } = cli();
const asJson = flag('json');
const fresh = flag('fresh');
const maxAgeHours = Math.max(0, Number(opt('max-age-hours', '6')) || 0);
const profile = opt('profile', process.env.AWS_PROFILE ?? 'gerdquest-dev');
const CACHE = join(homedir(), '.cache', 'gerdquest', 'costs.json');
// Dev's stack owns the account's one budget (platform-stack.ts, config.ownsBudget).
// Its name ends in a hash of the alert email, so it is found by this prefix.
const BUDGET_PREFIX = 'gerdquest-dev-monthly';

function cached(): CostReport | null {
  if (fresh) return null;
  try {
    const r = JSON.parse(readFileSync(CACHE, 'utf8')) as CostReport & { profile?: string };
    const age = Date.now() - Date.parse(r.fetchedAt);
    // A report from before a field was added (the stage split, the full-month figure) is fetched again.
    const current = 'stageColumns' in r && 'fullMonth' in r;
    return current && r.profile === profile && age >= 0 && age < maxAgeHours * 3_600_000 ? r : null;
  } catch {
    return null;
  }
}

async function fetchReport(): Promise<CostReport> {
  // Cost Explorer and Budgets live in us-east-1 whatever the resources' region.
  const ce = new CostExplorerClient({ region: 'us-east-1', profile });
  const today = new Date().toISOString().slice(0, 10);
  const days: CostDay[] = [];
  let currency = 'USD';
  let token: string | undefined;
  do {
    const out = await ce.send(
      new GetCostAndUsageCommand({
        TimePeriod: { Start: startOfLastMonth(today), End: nextDay(today) },
        Granularity: 'DAILY',
        Metrics: ['UnblendedCost'],
        GroupBy: [
          { Type: 'DIMENSION', Key: 'SERVICE' },
          { Type: 'TAG', Key: 'stage' },
        ],
        NextPageToken: token,
      }),
    );
    for (const r of out.ResultsByTime ?? ([] as ResultByTime[])) {
      const groups = (r.Groups ?? []).map((g) => {
        const m = g.Metrics?.UnblendedCost;
        if (m?.Unit) currency = m.Unit;
        return { keys: g.Keys ?? [], amount: Number(m?.Amount ?? 0) };
      });
      days.push({ date: r.TimePeriod!.Start!, groups });
    }
    token = out.NextPageToken;
  } while (token);

  // AWS can't forecast with too little history, or on a month's last day: then there is none.
  let forecast: number | null = null;
  try {
    const f = await ce.send(
      new GetCostForecastCommand({ TimePeriod: { Start: nextDay(today), End: startOfNextMonth(today) }, Metric: 'UNBLENDED_COST', Granularity: 'MONTHLY' }),
    );
    const mtd = days.filter((d) => d.date.startsWith(today.slice(0, 7))).reduce((a, d) => a + d.groups.reduce((b, g) => b + g.amount, 0), 0);
    forecast = mtd + Number(f.Total?.Amount ?? 0);
  } catch {
    forecast = null;
  }

  let budget: CostReport['budget'] = null;
  try {
    const account = (await new STSClient({ region: 'us-east-1', profile }).send(new GetCallerIdentityCommand({}))).Account!;
    const all = await new BudgetsClient({ region: 'us-east-1', profile }).send(new DescribeBudgetsCommand({ AccountId: account }));
    const b = all.Budgets?.find((x) => x.BudgetName?.startsWith(BUDGET_PREFIX));
    budget = b ? { name: b.BudgetName!, limit: Number(b.BudgetLimit?.Amount ?? 0) } : null;
  } catch {
    budget = null;
  }
  return buildCostReport({ today, currency, days, forecast, budget, fetchedAt: new Date().toISOString() });
}

let report = cached();
if (!report) {
  try {
    report = await fetchReport();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/not enabled|DataUnavailable/i.test(msg)) die('Cost Explorer is not turned on for this account yet. Open Billing → Cost Explorer once in the AWS console; data appears within a day.');
    if (/AccessDenied|not authorized/i.test(msg)) die(`Your AWS sign-in can't read costs (${msg}). It needs ce:GetCostAndUsage, ce:GetCostForecast and budgets:ViewBudget.`);
    throw e;
  }
  mkdirSync(join(homedir(), '.cache', 'gerdquest'), { recursive: true });
  writeFileSync(CACHE, JSON.stringify({ ...report, profile }));
}

if (asJson) {
  console.log(JSON.stringify(report));
} else {
  const $ = (n: number) => `$${n.toFixed(2)}`;
  console.log(`AWS spend (account-wide), fetched ${report.fetchedAt}\n`);
  console.log(`This month so far: ${$(report.monthToDate)}${report.forecast !== null ? `   forecast: ${$(report.forecast)}` : ''}`);
  if (report.fullMonth) console.log(`A full month at the current rate: ${$(report.fullMonth.atLast7Days)} (last 7 days), ${$(report.fullMonth.atLatestDay)} (latest day)`);
  if (report.budget) console.log(`Budget: ${$(report.monthToDate)} of ${$(report.budget.limit)} (${report.budget.name})`);
  console.log(`Last month: ${$(report.lastMonth)}\n`);
  console.log('By service           this month  last month');
  for (const s of report.services) console.log(`  ${s.service.slice(0, 32).padEnd(32)} ${$(s.monthToDate).padStart(9)}  ${$(s.lastMonth).padStart(9)}`);
  if (!report.services.length) console.log('  (nothing over a cent)');
  if (report.stages) for (const s of report.stages) console.log(`  stage ${s.stage}: ${$(s.monthToDate)}`);
  else console.log('\nBy stage: turn on the "stage" cost allocation tag in Billing to split dev and prod.');
}
