import {
  AdminAddUserToGroupCommand,
  AdminListGroupsForUserCommand,
  AdminRemoveUserFromGroupCommand,
  CognitoIdentityProviderClient,
  ListUsersCommand,
  ListUsersInGroupCommand,
  ResourceNotFoundException,
  type UserType,
} from '@aws-sdk/client-cognito-identity-provider';
import { STUDIO_GROUPS, type StudioGroup } from '@gerdquest/api-types/studio';
import type { StudioPerson } from '@gerdquest/api-types/account';

// Studio people (ADR 0012): who has which studio level. The levels are this
// service's user-pool groups, so the creator page's Admin tab asks here.

export interface PoolUser {
  username: string;
  sub: string;
  email: string;
  enabled: boolean;
}

/** The pool calls the Admin tab needs (memory in tests, Cognito live). */
export interface PeopleDirectory {
  /** Members of a group; [] when the group doesn't exist on this stage yet. */
  members(group: StudioGroup): Promise<PoolUser[]>;
  /** Accounts with this email (normally 0 or 1). */
  byEmail(email: string): Promise<PoolUser[]>;
  bySub(sub: string): Promise<PoolUser | null>;
  groupsOf(username: string): Promise<string[]>;
  add(username: string, group: StudioGroup): Promise<void>;
  remove(username: string, group: StudioGroup): Promise<void>;
}

/** Everyone with any studio level, by email. */
export async function listPeople(dir: PeopleDirectory): Promise<StudioPerson[]> {
  const people = new Map<string, StudioPerson>();
  for (const group of STUDIO_GROUPS) {
    for (const u of await dir.members(group)) {
      const p = people.get(u.sub) ?? { sub: u.sub, email: u.email, levels: [], enabled: u.enabled };
      p.levels.push(group);
      people.set(u.sub, p);
    }
  }
  return [...people.values()].sort((a, b) => a.email.localeCompare(b.email));
}

export type SetResult = { ok: true; person: StudioPerson } | { ok: false; status: number; error: 'no_account' | 'self_lockout'; detail: string };

/**
 * Give one account exactly these levels. An admin can't take the Admin level
 * away from themselves (someone else has to), so the studio always keeps one.
 */
export async function setLevels(dir: PeopleDirectory, callerSub: string, user: PoolUser, levels: StudioGroup[]): Promise<SetResult> {
  if (user.sub === callerSub && !levels.includes('owners')) {
    return { ok: false, status: 409, error: 'self_lockout', detail: 'you can’t remove your own Admin level; ask another admin' };
  }
  const has = new Set(await dir.groupsOf(user.username));
  for (const g of STUDIO_GROUPS) {
    if (levels.includes(g) && !has.has(g)) await dir.add(user.username, g);
    if (!levels.includes(g) && has.has(g)) await dir.remove(user.username, g);
  }
  return { ok: true, person: { sub: user.sub, email: user.email, levels: STUDIO_GROUPS.filter((g) => levels.includes(g)), enabled: user.enabled } };
}

const attr = (u: UserType, name: string) => u.Attributes?.find((a) => a.Name === name)?.Value ?? '';
const poolUser = (u: UserType): PoolUser => ({ username: u.Username!, sub: attr(u, 'sub'), email: attr(u, 'email'), enabled: u.Enabled !== false });
const quoted = (v: string) => `"${v.replace(/["\\]/g, '')}"`;

export function cognitoPeople(client: CognitoIdentityProviderClient, poolId: string): PeopleDirectory {
  const find = async (filter: string) => ((await client.send(new ListUsersCommand({ UserPoolId: poolId, Filter: filter, Limit: 5 }))).Users ?? []).map(poolUser);
  return {
    async members(group) {
      const out: PoolUser[] = [];
      let NextToken: string | undefined;
      try {
        do {
          const page = await client.send(new ListUsersInGroupCommand({ UserPoolId: poolId, GroupName: group, NextToken }));
          out.push(...(page.Users ?? []).map(poolUser));
          NextToken = page.NextToken;
        } while (NextToken);
      } catch (e) {
        if (e instanceof ResourceNotFoundException) return [];
        throw e;
      }
      return out;
    },
    byEmail: (email) => find(`email = ${quoted(email)}`),
    bySub: async (sub) => (await find(`sub = ${quoted(sub)}`))[0] ?? null,
    async groupsOf(username) {
      const out = await client.send(new AdminListGroupsForUserCommand({ UserPoolId: poolId, Username: username, Limit: 60 }));
      return (out.Groups ?? []).map((g) => g.GroupName!).filter(Boolean);
    },
    add: async (username, group) => void (await client.send(new AdminAddUserToGroupCommand({ UserPoolId: poolId, Username: username, GroupName: group }))),
    remove: async (username, group) => void (await client.send(new AdminRemoveUserFromGroupCommand({ UserPoolId: poolId, Username: username, GroupName: group }))),
  };
}
