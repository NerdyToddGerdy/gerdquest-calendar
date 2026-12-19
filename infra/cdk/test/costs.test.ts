import { describe, expect, it } from 'vitest';
import { buildCostReport, nextDay, startOfLastMonth, startOfNextMonth, type CostDay } from '../scripts/cost-data.js';
import { allStages } from './helpers.js';

// The owner's cost report (npm run costs, the Costs tab of the analytics viewer).

const day = (date: string, ...groups: [string, string, number][]): CostDay => ({ date, groups: groups.map(([svc, tag, amount]) => ({ keys: [svc, tag], amount })) });
const base = { today: '2026-12-10', currency: 'USD', forecast: 1.234, budget: { name: 'gerdquest-dev-monthly', limit: 10 }, fetchedAt: '2026-12-10T12:00:00Z' };

describe('cost report', () => {
  it('splits this month from last, by service and by day', () => {
    const r = buildCostReport({
      ...base,
      days: [day('2026-11-30', ['AWS Lambda', 'stage$dev', 0.4]), day('2026-12-01', ['AWS Lambda', 'stage$prod', 0.25], ['Amazon DynamoDB', 'stage$dev', 0.104]), day('2026-12-02', ['Amazon DynamoDB', 'stage$prod', 0.2])],
    });
    expect([r.monthToDate, r.lastMonth, r.forecast]).toEqual([0.55, 0.4, 1.23]);
    expect(r.daily).toEqual([
      { date: '2026-11-30', amount: 0.4 },
      { date: '2026-12-01', amount: 0.35 },
      { date: '2026-12-02', amount: 0.2 },
    ]);
    expect(r.services.map(({ service, monthToDate, lastMonth }) => ({ service, monthToDate, lastMonth }))).toEqual([
      { service: 'Amazon DynamoDB', monthToDate: 0.3, lastMonth: 0 },
      { service: 'AWS Lambda', monthToDate: 0.25, lastMonth: 0.4 },
    ]);
    expect(r.stages).toEqual([
      { stage: 'prod', monthToDate: 0.45 },
      { stage: 'dev', monthToDate: 0.1 },
    ]);
  });

  it('splits each service by stage for this month and last, with a column per stage and an untagged one for shared costs', () => {
    const r = buildCostReport({
      ...base,
      days: [
        day('2026-11-20', ['AWS Lambda', 'stage$dev', 0.4], ['AWS Lambda', 'stage$prod', 0.1], ['Amazon Route 53', 'stage$', 1.5]),
        day('2026-12-01', ['AWS Lambda', 'stage$prod', 0.25], ['Amazon Route 53', 'stage$', 1.5], ['AWS Cost Explorer', 'stage$', 0.02]),
        day('2026-12-02', ['AWS Lambda', 'stage$dev', 0.05], ['AWS Lambda', 'stage$staging', 0.03]),
      ],
    });
    // dev, prod, other stages, then untagged; a stage seen only last month still gets its column.
    expect(r.stageColumns).toEqual(['dev', 'prod', 'staging', 'untagged']);
    const lambda = r.services.find((s) => s.service === 'AWS Lambda')!;
    expect(lambda).toEqual({ service: 'AWS Lambda', monthToDate: 0.33, lastMonth: 0.5, byStage: { prod: 0.25, dev: 0.05, staging: 0.03 }, lastMonthByStage: { dev: 0.4, prod: 0.1 } });
    // Costs that can't be tagged stay visible, under untagged.
    expect(r.services.find((s) => s.service === 'Amazon Route 53')).toMatchObject({ byStage: { untagged: 1.5 }, lastMonthByStage: { untagged: 1.5 } });
    expect(r.services.find((s) => s.service === 'AWS Cost Explorer')).toMatchObject({ byStage: { untagged: 0.02 }, lastMonthByStage: {} });
    // The totals per stage add up to each month's total, and last month's total stays.
    expect(r.stageTotals).toEqual({ monthToDate: { prod: 0.25, untagged: 1.52, dev: 0.05, staging: 0.03 }, lastMonth: { dev: 0.4, prod: 0.1, untagged: 1.5 } });
    const sum = (o: Record<string, number>) => Math.round(Object.values(o).reduce((a, n) => a + n, 0) * 100) / 100;
    expect([sum(r.stageTotals.monthToDate), sum(r.stageTotals.lastMonth)]).toEqual([r.monthToDate, r.lastMonth]);
    expect(r.lastMonth).toBe(2);
  });

  it('shows only an untagged column while the stage tag is inactive', () => {
    const r = buildCostReport({ ...base, days: [day('2026-11-30', ['AWS Lambda', 'stage$', 0.4]), day('2026-12-01', ['AWS Lambda', 'stage$', 0.2])] });
    expect(r.stageColumns).toEqual(['untagged']);
    expect(r.services[0]).toMatchObject({ byStage: { untagged: 0.2 }, lastMonthByStage: { untagged: 0.4 }, lastMonth: 0.4 });
  });

  it('has no stage split until the tag is active, and leaves out services under a cent', () => {
    const r = buildCostReport({ ...base, forecast: null, days: [day('2026-12-01', ['Amazon S3', 'stage$', 0.001], ['AWS Lambda', 'stage$', 0.02])] });
    expect(r.stages).toBeNull();
    expect(r.services.map((s) => s.service)).toEqual(['AWS Lambda']);
    expect(r.forecast).toBeNull();
  });

  it('finds the months around a date, across a year end', () => {
    expect([startOfLastMonth('2027-01-15'), startOfNextMonth('2026-12-31'), nextDay('2026-12-31')]).toEqual(['2026-12-01', '2027-01-01', '2027-01-01']);
    expect([startOfLastMonth('2026-12-10'), startOfNextMonth('2026-12-10')]).toEqual(['2026-11-01', '2027-01-01']);
  });
});

describe.each([0, 1])('stage tag (%#)', (i) => {
  it('tags every stack with its stage, for splitting costs', () => {
    for (const s of allStages()[i]) {
      const stage = s.stack.split('-')[1];
      const tagged = Object.values(s.json.Resources ?? {}).filter((r) => Array.isArray(r.Properties?.Tags));
      for (const r of tagged) expect(r.Properties!.Tags, s.stack).toContainEqual({ Key: 'stage', Value: stage });
    }
  });
});
