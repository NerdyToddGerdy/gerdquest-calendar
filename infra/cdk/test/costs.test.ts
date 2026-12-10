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
    expect(r.services).toEqual([
      { service: 'Amazon DynamoDB', monthToDate: 0.3, lastMonth: 0 },
      { service: 'AWS Lambda', monthToDate: 0.25, lastMonth: 0.4 },
    ]);
    expect(r.stages).toEqual([
      { stage: 'prod', monthToDate: 0.45 },
      { stage: 'dev', monthToDate: 0.1 },
    ]);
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
