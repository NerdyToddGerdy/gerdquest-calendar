// Owner's tool (ADR 0007): give a player a studio access level, or take it away.
//
//   npm run studio:invite -- <email> [--editor | --admin] [--remove] [--stage dev|prod] [--json]
//
// Levels (Cognito groups, each including the ones before it):
//   (none)    creators: write campaigns of their own
//   --editor  editors:  also edit the game's live campaigns (ADR 0011)
//   --admin   owners:   everything (review, approve, every draft); --owner works too
// The player has to have signed in once already, so the account exists. Takes
// effect at their next sign-in (or within the hour, when their access token is
// refreshed). --remove takes away only the level named.
import { AdminAddUserToGroupCommand, AdminRemoveUserFromGroupCommand, CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { CREATORS_GROUP, EDITORS_GROUP, OWNERS_GROUP, STUDIO_GROUP_LABELS } from '@gerdquest/api-types/studio';
import { awsTarget, cli, die } from './cli.js';
import { userByEmail } from './cognito-user.js';

const { opt, flag, rest } = cli();
const admin = flag('admin') || flag('owner');
const editor = flag('editor');
const remove = flag('remove');
const asJson = flag('json'); // one JSON line, for the admin viewer's Creators tab
const target = awsTarget(opt);
const [email, ...extra] = rest();
if (!email || extra.length || !target || (admin && editor)) die('Usage: npm run studio:invite -- <email> [--editor | --admin] [--remove] [--stage dev|prod]', 2);

const { poolId, username } = await userByEmail(target, email);
const group = admin ? OWNERS_GROUP : editor ? EDITORS_GROUP : CREATORS_GROUP;
const cognito = new CognitoIdentityProviderClient({ region: target.region, profile: target.profile });
const input = { UserPoolId: poolId, Username: username, GroupName: group };
try {
  await cognito.send(remove ? new AdminRemoveUserFromGroupCommand(input) : new AdminAddUserToGroupCommand(input));
} catch (e) {
  if ((e as { name?: string }).name !== 'ResourceNotFoundException') throw e;
  die(`✗ The ${STUDIO_GROUP_LABELS[group]} level (${group}) isn't on ${target.stage} yet: deploy the backend there first`);
}
if (asJson) console.log(JSON.stringify({ ok: true, email, group, removed: remove, stage: target.stage }));
else console.log(`✓ ${remove ? 'Removed from' : 'Added to'} ${STUDIO_GROUP_LABELS[group]} (${group}) on ${target.stage}`);
