// Owner's tool: everyone with campaign-studio access on a stage (the creators
// and owners groups), with their drafts. Read-only. The admin viewer's
// Creators tab reads `--json`; changes go through `npm run studio:invite`.
//
//   aws sso login --profile gerdquest-dev
//   npm run studio:users                  # from the repo root: dev
//   npm run studio:users -- --stage prod --json
import { CognitoIdentityProviderClient, ListUsersInGroupCommand, type UserType } from '@aws-sdk/client-cognito-identity-provider';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { CREATORS_GROUP, OWNERS_GROUP } from '@gerdquest/api-types/studio';
import { studioRepository } from '../lib/services/studio/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { studioUsers, type GroupMember } from './studio-users-data.js';

const { opt, flag } = cli();
const asJson = flag('json');
const target = awsTarget(opt) ?? die('--stage must be dev or prod', 2);
const { stage, region, profile } = target;
const param = ssmReader(target);

const poolId = (await param(params.identityIssuer(stage))).split('/').pop()!;
const cognito = new CognitoIdentityProviderClient({ region, profile });
const attr = (u: UserType, name: string) => u.Attributes?.find((a) => a.Name === name)?.Value ?? '';

const members: GroupMember[] = [];
for (const group of [CREATORS_GROUP, OWNERS_GROUP] as const) {
  let NextToken: string | undefined;
  do {
    const page = await cognito.send(new ListUsersInGroupCommand({ UserPoolId: poolId, GroupName: group, NextToken }));
    for (const u of page.Users ?? []) members.push({ username: u.Username!, sub: attr(u, 'sub'), email: attr(u, 'email'), enabled: u.Enabled !== false, group });
    NextToken = page.NextToken;
  } while (NextToken);
}

const repo = studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), await param(params.studioTable(stage)));
const users = studioUsers(members, await repo.list());

if (asJson) {
  console.log(JSON.stringify({ stage, users }));
} else {
  console.log(`Studio access on ${stage}: ${users.length} ${users.length === 1 ? 'person' : 'people'}`);
  for (const u of users) {
    const roles = [u.owner && 'owner', u.creator && 'creator'].filter(Boolean).join(' + ');
    console.log(`  ${u.email}  ${roles}${u.enabled ? '' : '  (account disabled)'}  · ${u.drafts} drafts, ${u.submitted} in review, ${u.approved} approved${u.lastSaved ? ` · last saved ${u.lastSaved.slice(0, 16)}` : ''}`);
  }
}
