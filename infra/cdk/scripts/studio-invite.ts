// Owner's tool (ADR 0007): let a player use the campaign studio, or stop them.
//
//   npm run studio:invite -- <email> [--owner] [--remove] [--stage dev|prod] [--json]
//
// Adds the account to the `creators` group (`--owner`: the `owners` group,
// who review and approve). The player has to have signed in once already, so
// the account exists. Takes effect at their next sign-in (or within the hour,
// when their access token is refreshed).
import { AdminAddUserToGroupCommand, AdminRemoveUserFromGroupCommand, CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { CREATORS_GROUP, OWNERS_GROUP } from '@gerdquest/api-types/studio';
import { awsTarget, cli, die } from './cli.js';
import { userByEmail } from './cognito-user.js';

const { opt, flag, rest } = cli();
const owner = flag('owner');
const remove = flag('remove');
const asJson = flag('json'); // one JSON line, for the admin viewer's Creators tab
const target = awsTarget(opt);
const [email, ...extra] = rest();
if (!email || extra.length || !target) die('Usage: npm run studio:invite -- <email> [--owner] [--remove] [--stage dev|prod]', 2);

const { poolId, username } = await userByEmail(target, email);
const group = owner ? OWNERS_GROUP : CREATORS_GROUP;
const cognito = new CognitoIdentityProviderClient({ region: target.region, profile: target.profile });
const input = { UserPoolId: poolId, Username: username, GroupName: group };
await cognito.send(remove ? new AdminRemoveUserFromGroupCommand(input) : new AdminAddUserToGroupCommand(input));
if (asJson) console.log(JSON.stringify({ ok: true, email, group, removed: remove, stage: target.stage }));
else console.log(`✓ ${remove ? 'Removed from' : 'Added to'} ${group} on ${target.stage}`);
