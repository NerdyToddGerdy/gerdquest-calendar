import { describe, expect, it } from 'vitest';
import { makeHandler, type CounterStore } from '../lib/services/analytics/handlers/events.js';
import { campaignRows, formatCampaignRows } from '../scripts/campaign-report.js';
import { formatHeroRows, heroRows } from '../scripts/hero-report.js';
import { buildReport } from '../scripts/report-data.js';
import { byType, synth } from './helpers.js';

const analytics = (stage = 'dev') => synth({ stage }).find((s) => s.stack.endsWith('-analytics'))!;

describe('analytics stack', () => {
  it('owns an on-demand pk/sk table whose rows expire', () => {
    const [[, t]] = byType(analytics(), 'AWS::DynamoDB::GlobalTable');
    expect(t.Properties!.TableName).toBe('gerdquest-dev-analytics');
    expect(t.Properties!.TimeToLiveSpecification).toEqual({ AttributeName: 'ttl', Enabled: true });
  });

  it('takes events publicly, and gives campaign totals only behind the JWT authorizer (ADR 0012)', () => {
    const routes = byType(analytics(), 'AWS::ApiGatewayV2::Route').map(([, r]) => r.Properties!);
    expect(routes.map((r) => `${r.RouteKey}:${r.AuthorizationType ?? 'NONE'}`).sort()).toEqual(['GET /v1/admin/campaigns:JWT', 'GET /v1/creator/campaigns:JWT', 'POST /v1/events:NONE']);
  });

  it('allows only the site origins, tightly throttled', () => {
    const [[, api]] = byType(analytics(), 'AWS::ApiGatewayV2::Api');
    expect(api.Properties!.CorsConfiguration.AllowOrigins).toEqual(['https://dev.calendar.nerdygerdy.net', 'https://nerdytoddgerdy.github.io', 'http://localhost:5173']);
    const [[, stage]] = byType(analytics(), 'AWS::ApiGatewayV2::Stage');
    expect(stage.Properties!.DefaultRouteSettings.ThrottlingRateLimit).toBeLessThanOrEqual(5);
    expect(stage.Properties!.DefaultRouteSettings.ThrottlingBurstLimit).toBeLessThanOrEqual(10);
  });

  it('lets the public function only update counters, the totals one only read them, and the owners one only put and delete', () => {
    const policies = byType(analytics(), 'AWS::IAM::Policy').map(([, p]) => JSON.stringify(p.Properties!.PolicyDocument)).filter((d) => d.includes('dynamodb:'));
    const writer = policies.filter((d) => d.includes('dynamodb:UpdateItem'));
    const reader = policies.filter((d) => d.includes('dynamodb:Query'));
    const owners = policies.filter((d) => d.includes('dynamodb:PutItem'));
    expect(writer).toHaveLength(1);
    expect(reader).toHaveLength(1);
    expect(owners).toHaveLength(1);
    expect(writer[0]).not.toMatch(/dynamodb:(Get|Query|Scan|BatchGet|Delete|Put)/);
    expect(reader[0]).not.toMatch(/dynamodb:(Update|Delete|Put|BatchWrite)/);
    expect(owners[0]).not.toMatch(/dynamodb:(Get|Query|Scan|BatchGet|Update)/);
  });

  it('hears who owns a published campaign from the studio (ADR 0013)', () => {
    const rules = byType(analytics(), 'AWS::Events::Rule').map(([, r]) => r.Properties!.EventPattern);
    expect(rules).toContainEqual({ source: ['gerdquest.studio'], 'detail-type': ['CampaignOwnerSet'] });
  });

  it('publishes its URL to SSM', () => {
    const names = byType(analytics(), 'AWS::SSM::Parameter').map(([, r]) => r.Properties!.Name);
    expect(names).toEqual(['/gerdquest/dev/analytics/api-url']);
  });

  it('prod keeps the table and has no PITR (disposable counters)', () => {
    const [[, t]] = byType(analytics('prod'), 'AWS::DynamoDB::GlobalTable');
    expect(t.DeletionPolicy).toBe('Retain');
    expect(t.Properties!.Replicas[0].DeletionProtectionEnabled).toBe(true);
    expect(t.Properties!.Replicas[0].PointInTimeRecoverySpecification.PointInTimeRecoveryEnabled).toBe(false);
  });
});

describe('events handler', () => {
  const NOW = new Date('2026-12-01T10:00:00Z');
  const run = async (body: unknown, extra: Record<string, unknown> = {}) => {
    const calls: [string, string, number][] = [];
    const store: CounterStore = { increment: async (pk, sk, ttl) => void calls.push([pk, sk, ttl]) };
    const res = (await makeHandler(store, () => NOW)({ body: typeof body === 'string' ? body : JSON.stringify(body), isBase64Encoded: false, ...extra })) as { statusCode: number };
    return { status: res.statusCode, calls };
  };
  const TTL = Math.floor(NOW.getTime() / 1000) + 400 * 86400;

  it.each([
    [{ event: 'visit' }, 'visit#-'],
    [{ event: 'campaign_started', campaign: 'verdant' }, 'campaign_started#verdant'],
    [{ event: 'campaign_finished', campaign: 'verdant' }, 'campaign_finished#verdant'],
    [{ event: 'campaign_rated', campaign: 'verdant', stars: 4 }, 'campaign_rated#verdant#4'],
    [{ event: 'page_completed', campaign: 'verdant', week: 3 }, 'page_completed#verdant#w03'],
    [{ event: 'days_played', days: 7 }, 'days_played#007'],
    [{ event: 'signed_in' }, 'signed_in#-'],
    [{ event: 'hero_chosen', campaign: 'verdant', hero: 'va_brannoc', how: 'start' }, 'hero_chosen#verdant#start#va_brannoc'],
    [{ event: 'hero_chosen', campaign: 'brightwatch', hero: 'bw-hask', how: 'carry_on' }, 'hero_chosen#brightwatch#carry_on#bw-hask'],
  ])('counts %j', async (body, sk) => {
    const r = await run(body);
    expect(r.status).toBe(204);
    expect(r.calls).toEqual([['DAY#2026-12-01', sk, TTL]]);
  });

  it.each([
    ['unknown event', { event: 'evil' }],
    ['reserved event', { event: 'purchase_completed' }],
    ['extra field (personal data)', { event: 'visit', email: 'a@b.c' }],
    ['note text in a dimension', { event: 'campaign_started', campaign: 'Dear diary, my name is X' }],
    ['hero name instead of id', { event: 'hero_chosen', campaign: 'verdant', hero: 'Brannoc the Bold', how: 'start' }],
    ['hero choice with an unknown how', { event: 'hero_chosen', campaign: 'verdant', hero: 'va_brannoc', how: 'preview' }],
    ['hero choice with a player name', { event: 'hero_chosen', campaign: 'verdant', hero: 'va_brannoc', how: 'start', name: 'Bo' }],
    ['unlisted milestone', { event: 'days_played', days: 8 }],
    ['finish with extra detail', { event: 'campaign_finished', campaign: 'verdant', hero: 'wren' }],
    ['rating above 5', { event: 'campaign_rated', campaign: 'verdant', stars: 6 }],
    ['rating of 0', { event: 'campaign_rated', campaign: 'verdant', stars: 0 }],
    ['half a star', { event: 'campaign_rated', campaign: 'verdant', stars: 3.5 }],
    ['rating with a written review', { event: 'campaign_rated', campaign: 'verdant', stars: 5, text: 'Loved it, my name is X' }],
    ['week out of range', { event: 'page_completed', campaign: 'verdant', week: 500 }],
    ['not JSON', 'nope'],
    ['empty', ''],
  ])('refuses %s without storing anything', async (_n, body) => {
    const r = await run(body);
    expect(r.status).toBe(400);
    expect(r.calls).toEqual([]);
  });

  it('refuses a large body', async () => {
    const r = await run({ event: 'visit', pad: 'x'.repeat(600) });
    expect(r.status).toBe(413);
    expect(r.calls).toEqual([]);
  });

  it('reads base64 bodies', async () => {
    const r = await run(Buffer.from('{"event":"visit"}').toString('base64'), { isBase64Encoded: true });
    expect(r.status).toBe(204);
  });
});

describe('hero report', () => {
  const total = new Map([
    ['hero_chosen#verdant#start#a', 3],
    ['hero_chosen#verdant#carry_on#a', 1],
    ['hero_chosen#verdant#start#b', 4],
    ['visit#-', 99],
  ]);
  it('lists every roster hero, including ones picked 0 times, with shares', () => {
    const rows = heroRows(total, [
      { campaign: 'verdant', heroes: ['a', 'b', 'c'] },
      { campaign: 'emberroad', heroes: ['x'] },
    ]);
    expect(rows.filter((r) => r.campaign === 'verdant').map((r) => [r.hero, r.start, r.carryOn, r.share])).toEqual([
      ['a', 3, 1, 0.5],
      ['b', 4, 0, 0.5],
      ['c', 0, 0, 0],
    ]);
    expect(rows.find((r) => r.hero === 'x')).toMatchObject({ start: 0, carryOn: 0, share: 0 });
    expect(formatHeroRows(rows).join('\n')).toMatch(/c\s+start\s+0\s+carry on\s+0\s+0%/);
  });
  it('still shows a counted hero missing from the roster', () => {
    expect(heroRows(total, []).map((r) => r.hero)).toEqual(['a', 'b']);
  });
});

describe('campaign report', () => {
  const total = new Map([
    ['campaign_started#verdant', 4],
    ['campaign_finished#verdant', 1],
    ['campaign_started#brightwatch', 6],
    ['campaign_finished#old-one', 2],
    ['campaign_rated#verdant#5', 2],
    ['campaign_rated#verdant#2', 1],
    ['campaign_rated#verdant#9', 7],
    ['page_completed#verdant#w01', 9],
    // A run started before the counts began: no start, but its pages still list it.
    ['page_completed#played-on#w04', 3],
    ['page_completed#played-on#w05', 2],
    ['visit#-', 30],
  ]);
  it('pairs starts with finishes, counts pages and averages star ratings per campaign, most started first', () => {
    expect(campaignRows(total)).toEqual([
      { campaign: 'brightwatch', started: 6, finished: 0, pages: 0, ratings: 0, stars: null },
      { campaign: 'verdant', started: 4, finished: 1, pages: 9, ratings: 3, stars: 4 },
      { campaign: 'played-on', started: 0, finished: 0, pages: 5, ratings: 0, stars: null },
      { campaign: 'old-one', started: 0, finished: 2, pages: 0, ratings: 0, stars: null },
    ]);
  });
  it('shows a finish rate and rating, and none when nothing started or was rated', () => {
    const lines = formatCampaignRows(campaignRows(total));
    expect(lines[2]).toMatch(/verdant\s+4\s+1\s+9\s+25%\s+4\.0★ \(3\)$/);
    expect(lines[3]).toMatch(/played-on\s+0\s+0\s+5\s+—\s+—$/);
    expect(lines[4]).toMatch(/old-one\s+0\s+2\s+0\s+—\s+—$/);
    expect(formatCampaignRows([])).toEqual(['  (no campaigns played yet)']);
  });
});

describe('report data', () => {
  const perDay = new Map([
    ['2026-12-01', new Map([['visit#web', 3], ['campaign_started#santa', 2], ['hero_chosen#santa#start#ss_holly', 2]])],
    ['2026-12-02', new Map([['visit#web', 5], ['page_completed#santa', 4], ['campaign_finished#santa', 1], ['signed_in#email', 1]])],
  ]);
  const report = buildReport({ table: 't', stage: 'dev' }, perDay, [{ campaign: 'santa', heroes: ['ss_holly', 'ss_birch'] }]);

  it('sums each day into the daily columns, oldest first', () => {
    expect(report.days).toBe(2);
    expect(report.daily).toEqual([
      { date: '2026-12-01', active: 3, started: 2, finished: 0, pages: 0, signedIn: 0 },
      { date: '2026-12-02', active: 5, started: 0, finished: 1, pages: 4, signedIn: 1 },
    ]);
  });

  it('totals every counter and builds the campaign and hero rows from them', () => {
    expect(report.totals['visit#web']).toBe(8);
    expect(Object.keys(report.totals)).toEqual([...Object.keys(report.totals)].sort());
    expect(report.campaigns).toEqual([{ campaign: 'santa', started: 2, finished: 1, pages: 4, ratings: 0, stars: null }]);
    expect(report.heroes.map((h) => [h.hero, h.start, h.share])).toEqual([
      ['ss_holly', 2, 1],
      ['ss_birch', 0, 0],
    ]);
  });

  it('survives a JSON round trip (the Textual viewer reads it as JSON)', () => {
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });
});
