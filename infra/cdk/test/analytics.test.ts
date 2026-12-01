import { describe, expect, it } from 'vitest';
import { makeHandler, type CounterStore } from '../lib/services/analytics/handlers/events.js';
import { byType, synth } from './helpers.js';

const analytics = (stage = 'dev') => synth({ stage }).find((s) => s.stack.endsWith('-analytics'))!;

describe('analytics stack', () => {
  it('owns an on-demand pk/sk table whose rows expire', () => {
    const [[, t]] = byType(analytics(), 'AWS::DynamoDB::GlobalTable');
    expect(t.Properties!.TableName).toBe('gerdquest-dev-analytics');
    expect(t.Properties!.TimeToLiveSpecification).toEqual({ AttributeName: 'ttl', Enabled: true });
  });

  it('has one public POST route, no authorizer and no identity lookup', () => {
    const routes = byType(analytics(), 'AWS::ApiGatewayV2::Route').map(([, r]) => r.Properties!);
    expect(routes.map((r) => r.RouteKey)).toEqual(['POST /v1/events']);
    expect(routes[0].AuthorizationType ?? 'NONE').toBe('NONE');
    expect(byType(analytics(), 'AWS::ApiGatewayV2::Authorizer')).toEqual([]);
    expect(JSON.stringify(analytics().json)).not.toContain('/identity/');
  });

  it('allows only POST from the site origins, tightly throttled', () => {
    const [[, api]] = byType(analytics(), 'AWS::ApiGatewayV2::Api');
    expect(api.Properties!.CorsConfiguration.AllowMethods).toEqual(['POST']);
    expect(api.Properties!.CorsConfiguration.AllowHeaders).toEqual(['content-type']);
    expect(api.Properties!.CorsConfiguration.AllowOrigins).toEqual(['https://nerdytoddgerdy.github.io', 'http://localhost:5173']);
    const [[, stage]] = byType(analytics(), 'AWS::ApiGatewayV2::Stage');
    expect(stage.Properties!.DefaultRouteSettings.ThrottlingRateLimit).toBeLessThanOrEqual(5);
    expect(stage.Properties!.DefaultRouteSettings.ThrottlingBurstLimit).toBeLessThanOrEqual(10);
  });

  it('lets the function only update items: it cannot read counters back', () => {
    const doc = JSON.stringify(byType(analytics(), 'AWS::IAM::Policy').map(([, p]) => p.Properties!.PolicyDocument));
    expect(doc).toContain('dynamodb:UpdateItem');
    expect(doc).not.toMatch(/dynamodb:(Get|Query|Scan|BatchGet|Delete|Put)/);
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
    [{ event: 'page_completed', campaign: 'verdant', week: 3 }, 'page_completed#verdant#w03'],
    [{ event: 'days_played', days: 7 }, 'days_played#007'],
    [{ event: 'signed_in' }, 'signed_in#-'],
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
    ['unlisted milestone', { event: 'days_played', days: 8 }],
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
