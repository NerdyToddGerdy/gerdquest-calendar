// The Creators tab of the admin viewer (tools/analytics-tui): who has studio
// access on a stage, and what they've written. Pure, so it can be tested
// without AWS; studio-users.ts fetches the inputs.
import type { DraftStatus, StudioGroup } from '@gerdquest/api-types/studio';

/** A member of a studio group, as Cognito lists them. */
export interface GroupMember {
  username: string;
  sub: string;
  email: string;
  /** False if the whole account is disabled in Cognito (not just studio access). */
  enabled: boolean;
  group: StudioGroup;
}

export interface DraftSummary {
  owner: string;
  status: DraftStatus;
  updated: string;
  title: string;
}

export interface StudioUser {
  email: string;
  sub: string;
  username: string;
  /** In the creators group: can write campaigns. */
  creator: boolean;
  /** In the editors group: can also edit the game's live campaigns. */
  editor: boolean;
  /** In the owners group (admin): everything, including review and approval. */
  owner: boolean;
  enabled: boolean;
  drafts: number;
  submitted: number;
  approved: number;
  /** When they last saved any draft (ISO), or null. */
  lastSaved: string | null;
  titles: string[];
}

/** One row per person with studio access, admins first, then live editors, then by email. */
export function studioUsers(members: GroupMember[], drafts: DraftSummary[]): StudioUser[] {
  const bySub = new Map<string, StudioUser>();
  for (const m of members) {
    const u = bySub.get(m.sub) ?? {
      email: m.email, sub: m.sub, username: m.username, creator: false, editor: false, owner: false, enabled: m.enabled,
      drafts: 0, submitted: 0, approved: 0, lastSaved: null, titles: [],
    };
    if (m.group === 'owners') u.owner = true;
    else if (m.group === 'editors') u.editor = true;
    else u.creator = true;
    bySub.set(m.sub, u);
  }
  for (const d of drafts) {
    const u = bySub.get(d.owner);
    if (!u) continue; // a former creator's drafts: not listed here
    u.drafts++;
    if (d.status === 'submitted') u.submitted++;
    if (d.status === 'approved') u.approved++;
    if (!u.lastSaved || d.updated > u.lastSaved) u.lastSaved = d.updated;
    u.titles.push(d.title);
  }
  return [...bySub.values()].sort((a, b) => Number(b.owner) - Number(a.owner) || Number(b.editor) - Number(a.editor) || a.email.localeCompare(b.email));
}
