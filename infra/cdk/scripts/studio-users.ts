// Owner's tool: everyone with campaign-studio access on a stage (the creators,
// editors and owners groups), with their drafts. Read-only. The admin viewer's
// Creators tab reads `--json`; changes go through `npm run studio:invite`.
//
//   aws sso login --profile gerdquest-dev
//   npm run studio:users                  # from the repo root: dev
//   npm run studio:users -- --stage prod --json
import { CognitoIdentityProviderClient, ListUsersInGroupCommand, type UserType } from '@aws-sdk/client-cognito-identity-provider';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { STUDIO_GROUP_LABELS, STUDIO_GROUPS, type StudioGroup } from '@gerdquest/api-types/studio';
import { studioRepository } from '../lib/services/studio/repository.js';
import { params } from '../lib/shared/contracts.js';
import { awsTarget, cli, die, ssmReader } from './cli.js';
import { liveCampaigns, readyDrafts, studioUsers, type GroupMember } from './studio-users-data.js';

const { opt, flag } = cli();
const asJson = flag('json');
const target = awsTarget(opt) ?? die('--stage must be dev or prod', 2);
const { stage, region, profile } = target;
const param = ssmReader(target);

const poolId = (await param(params.identityIssuer(stage))).split('/').pop()!;
const cognito = new CognitoIdentityProviderClient({ region, profile });
const attr = (u: UserType, name: string) => u.Attributes?.find((a) => a.Name === name)?.Value ?? '';

const members: GroupMember[] = [];
// A level added since the stage was last deployed (its group not created yet) is
// listed as missing rather than failing the whole report.
const missingGroups: string[] = [];
for (const group of STUDIO_GROUPS) {
  let NextToken: string | undefined;
  try {
    do {
      const page = await cognito.send(new ListUsersInGroupCommand({ UserPoolId: poolId, GroupName: group, NextToken }));
      for (const u of page.Users ?? []) members.push({ username: u.Username!, sub: attr(u, 'sub'), email: attr(u, 'email'), enabled: u.Enabled !== false, group });
      NextToken = page.NextToken;
    } while (NextToken);
  } catch (e) {
    if ((e as { name?: string }).name !== 'ResourceNotFoundException') throw e;
    missingGroups.push(group);
  }
}

const repo = studioRepository(DynamoDBDocumentClient.from(new DynamoDBClient({ region, profile })), await param(params.studioTable(stage)));
const drafts = await repo.list();
const users = studioUsers(members, drafts);
const live = liveCampaigns(drafts);
const ready = readyDrafts(drafts, members);

if (asJson) {
  console.log(JSON.stringify({ stage, users, live, ready, missingGroups }));
} else {
  if (missingGroups.length) console.log(`• Not on ${stage} yet (deploy the backend): ${missingGroups.map((g) => STUDIO_GROUP_LABELS[g as StudioGroup]).join(', ')}`);
  console.log(`Studio access on ${stage}: ${users.length} ${users.length === 1 ? 'person' : 'people'}`);
  for (const u of users) {
    const roles = [u.owner && 'admin', u.editor && 'live editor', u.creator && 'creator'].filter(Boolean).join(' + ');
    console.log(`  ${u.email}  ${roles}${u.enabled ? '' : '  (account disabled)'}  · ${u.drafts} drafts, ${u.submitted} in review, ${u.approved} approved${u.lastSaved ? ` · last saved ${u.lastSaved.slice(0, 16)}` : ''}`);
  }
  console.log(`Live campaigns in the studio: ${live.length}`);
  for (const l of live) console.log(`  ${l.campaignId}  "${l.title}"  ${l.status}  · ${l.saves} saves${l.problems ? `, ${l.problems} to fix` : ''}`);
  console.log(`Approved, ready to publish: ${ready.length}`);
  for (const r of ready) console.log(`  ${r.draftId}  "${r.title}"  by ${r.owner}${r.freeOnly ? '  (free only)' : ''}  · npm run studio:publish -- ${r.draftId}${r.freeOnly ? ' --free' : ''} --stage ${stage} --to dev|prod|both`);
}
