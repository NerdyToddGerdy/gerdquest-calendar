// The admin viewer's Creators tab: who has studio access, from the Cognito
// groups and the studio's drafts (scripts/studio-users-data.ts).
import { describe, expect, it } from 'vitest';
import { studioUsers, type DraftSummary, type GroupMember } from '../scripts/studio-users-data.js';

const member = (sub: string, email: string, group: GroupMember['group'], enabled = true): GroupMember => ({ username: sub, sub, email, enabled, group });
const draft = (owner: string, status: DraftSummary['status'], updated: string, title = 'T'): DraftSummary => ({ owner, status, updated, title });

describe('studio users', () => {
  it('lists each person once with both roles, owners first', () => {
    const users = studioUsers([member('b', 'b@x.test', 'creators'), member('a', 'a@x.test', 'creators'), member('a', 'a@x.test', 'owners')], []);
    expect(users.map((u) => [u.email, u.owner, u.creator])).toEqual([
      ['a@x.test', true, true],
      ['b@x.test', false, true],
    ]);
  });

  it('counts drafts by status and finds the last save', () => {
    const [u] = studioUsers([member('a', 'a@x.test', 'creators')], [
      draft('a', 'draft', '2026-12-01T00:00:00Z', 'One'),
      draft('a', 'submitted', '2026-12-10T00:00:00Z', 'Two'),
      draft('a', 'approved', '2026-12-05T00:00:00Z', 'Three'),
      draft('gone', 'draft', '2026-12-11T00:00:00Z', 'Not listed'),
    ]);
    expect(u).toMatchObject({ drafts: 3, submitted: 1, approved: 1, lastSaved: '2026-12-10T00:00:00Z', titles: ['One', 'Two', 'Three'] });
  });

  it('shows an account disabled in Cognito', () => {
    expect(studioUsers([member('a', 'a@x.test', 'creators', false)], [])[0]!.enabled).toBe(false);
  });
});
