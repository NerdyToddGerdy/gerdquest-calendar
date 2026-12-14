// The admin viewer's Creators tab: who has studio access, from the Cognito
// groups and the studio's drafts (scripts/studio-users-data.ts).
import { describe, expect, it } from 'vitest';
import { liveCampaigns, readyDrafts, studioUsers, type DraftSummary, type GroupMember } from '../scripts/studio-users-data.js';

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

describe('the three levels, live campaigns and what is ready to publish', () => {
  it('marks each level, admins first, then live editors', () => {
    const users = studioUsers([member('c', 'c@x.test', 'creators'), member('e', 'e@x.test', 'editors'), member('a', 'a@x.test', 'owners')], []);
    expect(users.map((u) => [u.email, u.owner, u.editor, u.creator])).toEqual([
      ['a@x.test', true, false, false],
      ['e@x.test', false, true, false],
      ['c@x.test', false, false, true],
    ]);
  });

  it('lists live campaigns by title, never-edited ones as in the game, and none as anyone\'s draft', () => {
    const drafts: DraftSummary[] = [
      { id: 'd2', owner: 'builtin', status: 'draft', updated: '2026-12-14', title: 'The Starwake', revision: 0, problems: 0, builtIn: 'starwake' },
      { id: 'd1', owner: 'builtin', status: 'submitted', updated: '2026-12-14', title: 'Saving Santa', revision: 3, problems: 1, builtIn: 'santa' },
    ];
    expect(liveCampaigns(drafts).map((l) => [l.campaignId, l.status, l.saves])).toEqual([['santa', 'submitted', 3], ['starwake', 'as in the game', 0]]);
    expect(studioUsers([], drafts)).toEqual([]);
  });

  it('lists approved drafts to publish, with who made them and whether they must be free; live campaigns are not among them', () => {
    const drafts: DraftSummary[] = [
      { id: 'x', owner: 'c', status: 'approved', updated: '2026-12-10', title: 'Own art', rights: { version: 2, at: '', aiArt: false } },
      { id: 'y', owner: 'gone', status: 'approved', updated: '2026-12-12', title: 'Older one' },
      { id: 'z', owner: 'builtin', status: 'approved', updated: '2026-12-13', title: 'Live', builtIn: 'santa' },
      { id: 'w', owner: 'c', status: 'draft', updated: '2026-12-13', title: 'Not yet' },
    ];
    expect(readyDrafts(drafts, [member('c', 'c@x.test', 'creators')])).toEqual([
      { draftId: 'y', title: 'Older one', owner: '(former creator)', freeOnly: true, updated: '2026-12-12' },
      { draftId: 'x', title: 'Own art', owner: 'c@x.test', freeOnly: false, updated: '2026-12-10' },
    ]);
  });
});
