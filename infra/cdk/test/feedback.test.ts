import { describe, expect, it } from 'vitest';
import { FEEDBACK_DAILY_CAP, type FeedbackItem } from '@gerdquest/api-types/feedback';
import { makeHandler, type FeedbackStore } from '../lib/services/feedback/handlers/submit.js';
import { formatFeedback, isFeedbackStatus, statusLabel, statusUpdate, type FeedbackRow } from '../scripts/feedback-format.js';
import { byType, synth } from './helpers.js';

const ORIGIN = 'https://nerdytoddgerdy.github.io';
const NOW = new Date('2026-12-12T10:00:00Z');
const good = { kind: 'idea', message: 'More dragons, please.', version: '0.49.0', elapsedMs: 12_000 };

function setup(cap = FEEDBACK_DAILY_CAP) {
  const items: FeedbackItem[] = [];
  const counts = new Map<string, number>();
  const store: FeedbackStore = {
    takeSlot: async (pk, max) => {
      const n = counts.get(pk) ?? 0;
      if (n >= Math.min(max, cap)) return false;
      counts.set(pk, n + 1);
      return true;
    },
    put: async (item) => void items.push(item),
  };
  const handler = makeHandler(store, { origins: [ORIGIN], now: () => NOW, nonce: () => 'abc123' });
  const send = async (body: unknown, origin: string | null = ORIGIN) =>
    ((await handler({ body: typeof body === 'string' ? body : JSON.stringify(body), isBase64Encoded: false, headers: origin ? { origin } : {} })) as { statusCode: number }).statusCode;
  return { items, counts, send };
}

describe('feedback endpoint', () => {
  it('stores a message under its day, with no identifier, and expires it after 90 days', async () => {
    const { items, send } = setup();
    expect(await send(good)).toBe(204);
    expect(items).toEqual([
      { pk: 'MSG#2026-12-12', sk: '2026-12-12T10:00:00.000Z#abc123', kind: 'idea', message: 'More dragons, please.', version: '0.49.0', at: '2026-12-12T10:00:00.000Z', ttl: NOW.getTime() / 1000 + 90 * 86_400 },
    ]);
  });

  it('keeps an email only when one was included, with whether it is OK to reach out', async () => {
    const { items, send } = setup();
    expect(await send({ ...good, email: 'player@example.com', contactOk: true })).toBe(204);
    expect(await send({ ...good, email: 'quiet@example.com' })).toBe(204);
    expect(items.map((i) => [i.email, i.contactOk])).toEqual([
      ['player@example.com', true],
      ['quiet@example.com', false],
    ]);
  });

  it.each([
    ['another site', good, 'https://evil.example'],
    ['no origin', good, null],
  ])('refuses %s (403)', async (_n, body, origin) => {
    const { items, send } = setup();
    expect(await send(body, origin)).toBe(403);
    expect(items).toEqual([]);
  });

  it.each([
    ['an empty message', { ...good, message: '   ' }],
    ['a message over 1000 characters', { ...good, message: 'x'.repeat(1001) }],
    ['an unknown kind', { ...good, kind: 'rant' }],
    ['an extra field', { ...good, name: 'Bo' }],
    ['a bad email', { ...good, email: 'not-an-email' }],
    ['OK to reach out with no email', { ...good, contactOk: true }],
    ['no version', { ...good, version: undefined }],
    ['not JSON', 'nope'],
  ])('refuses %s (400) and keeps nothing', async (_n, body) => {
    const { items, send } = setup();
    expect(await send(body)).toBe(400);
    expect(items).toEqual([]);
  });

  it('refuses a large body (413)', async () => {
    const { send } = setup();
    expect(await send({ ...good, website: 'x'.repeat(5000) })).toBe(413);
  });

  it.each([
    ['the hidden field is filled', { ...good, website: 'http://spam.example' }],
    ['it was sent faster than a person types', { ...good, elapsedMs: 800 }],
  ])('pretends to accept, but keeps nothing and uses no slot, when %s', async (_n, body) => {
    const { items, counts, send } = setup();
    expect(await send(body)).toBe(204);
    expect(items).toEqual([]);
    expect(counts.size).toBe(0);
  });

  it('stops at the daily cap (429) without storing more', async () => {
    const { items, send } = setup(3);
    for (let i = 0; i < 3; i++) expect(await send(good)).toBe(204);
    expect(await send(good)).toBe(429);
    expect(items).toHaveLength(3);
  });
});

describe.each(['dev', 'prod'])('feedback stack (%s)', (stage) => {
  const stack = synth({ stage }).find((s) => s.stack.endsWith('-feedback'))!;

  it('throttles its API to 1 request/s with bursts of 5', () => {
    const [[, st]] = byType(stack, 'AWS::ApiGatewayV2::Stage');
    expect(st.Properties!.DefaultRouteSettings).toMatchObject({ ThrottlingRateLimit: 1, ThrottlingBurstLimit: 5 });
  });

  it('lets its function write messages but never read them', () => {
    const docs = byType(stack, 'AWS::IAM::Policy').map(([, p]) => JSON.stringify(p.Properties!.PolicyDocument));
    const dynamo = docs.filter((d) => d.includes('dynamodb:'));
    expect(dynamo.length).toBeGreaterThan(0);
    for (const d of dynamo) expect(d).not.toMatch(/dynamodb:(GetItem|Query|Scan|BatchGetItem)/);
  });

  it('expires messages by TTL and keeps no point-in-time backup', () => {
    const [[, t]] = byType(stack, 'AWS::DynamoDB::GlobalTable');
    expect(t.Properties!.TimeToLiveSpecification).toMatchObject({ AttributeName: 'ttl', Enabled: true });
    expect(JSON.stringify(t.Properties)).not.toMatch(/"PointInTimeRecoveryEnabled":true/);
  });
});

describe('owner feedback report', () => {
  const rows = [
    { at: '2026-12-10T09:00:00.000Z', kind: 'idea', message: 'Dragons.', version: '0.49.0' },
    { at: '2026-12-11T18:30:00.000Z', kind: 'problem', message: 'Page froze\non day 3.', email: 'a@example.com', contactOk: true, version: '0.49.0' },
    { at: '2026-12-11T08:00:00.000Z', kind: 'other', message: 'Hi!', email: 'b@example.com', contactOk: false, version: '0.49.0' },
  ];
  it('lists newest first, saying whether and how to reply', () => {
    const lines = formatFeedback(rows);
    expect(lines[0]).toBe('2026-12-11 18:30 UTC  Problem  v0.49.0  [New]  (a@example.com — OK to reach out)');
    expect(lines.slice(1, 3)).toEqual(['  Page froze', '  on day 3.']);
    expect(lines).toContain('2026-12-11 08:00 UTC  Other  v0.49.0  [New]  (b@example.com — please don’t reach out)'.replace('’', "'"));
    expect(lines).toContain('2026-12-10 09:00 UTC  Idea  v0.49.0  [New]  (anonymous)');
  });
  it('filters by kind, and says when there is nothing', () => {
    expect(formatFeedback(rows, 'idea')[0]).toMatch(/Idea/);
    expect(formatFeedback([], undefined)).toEqual(['(no feedback in this window)']);
  });
  it('shows where the owner is with each message, and can leave out completed ones', () => {
    const marked: FeedbackRow[] = [
      { ...rows[0]!, status: 'viewed', statusAt: '2026-12-12T00:00:00.000Z' },
      { ...rows[1]!, status: 'completed', statusAt: '2026-12-12T00:00:00.000Z' },
      rows[2]!,
    ];
    expect(statusLabel(marked[0]!)).toBe('Viewed');
    expect(statusLabel(marked[1]!)).toBe('Completed');
    expect(statusLabel(marked[2]!)).toBe('New');
    expect(formatFeedback(marked).join('\n')).toMatch(/Problem {2}v0\.49\.0 {2}\[Completed\]/);
    const open = formatFeedback(marked, undefined, true).join('\n');
    expect(open).not.toMatch(/Page froze/);
    expect(open).toMatch(/Dragons\./);
    expect(open).toMatch(/\[Viewed\]/);
  });
});

describe('marking feedback (npm run feedback:mark)', () => {
  it('sets the status and when, only on a message that exists, leaving the rest of it alone', () => {
    const u = statusUpdate('completed', '2026-12-15T10:00:00.000Z');
    expect(u.ConditionExpression).toBe('attribute_exists(pk)');
    expect(u.UpdateExpression).toBe('SET #status = :status, #statusAt = :at');
    expect(u.ExpressionAttributeValues).toEqual({ ':status': 'completed', ':at': '2026-12-15T10:00:00.000Z' });
    expect(u.UpdateExpression).not.toMatch(/ttl|message|email/);
  });
  it('back to new clears it', () => {
    const u = statusUpdate('new', '2026-12-15T10:00:00.000Z');
    expect(u.UpdateExpression).toBe('REMOVE #status, #statusAt');
    expect('ExpressionAttributeValues' in u).toBe(false);
  });
  it('knows the statuses', () => {
    expect(['new', 'viewed', 'completed'].every(isFeedbackStatus)).toBe(true);
    expect(isFeedbackStatus('done')).toBe(false);
    expect(isFeedbackStatus(undefined)).toBe(false);
  });
});
