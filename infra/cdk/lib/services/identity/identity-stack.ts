import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, SecretValue, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { EventBus } from 'aws-cdk-lib/aws-events';
import {
  AccountRecovery,
  CfnUserPoolGroup,
  FeaturePlan,
  ManagedLoginVersion,
  OAuthScope,
  ProviderAttribute,
  UserPool,
  UserPoolClientIdentityProvider,
  UserPoolIdentityProviderGoogle,
  UserPoolOperation,
} from 'aws-cdk-lib/aws-cognito';
import { Effect, Policy, PolicyStatement, Role, WebIdentityPrincipal } from 'aws-cdk-lib/aws-iam';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { Config } from '../../shared/config.js';
import { CREATORS_GROUP, EDITORS_GROUP, OWNERS_GROUP } from '@gerdquest/api-types/studio';
import { params } from '../../shared/contracts.js';
import { dataRemovalPolicy } from '../../shared/naming.js';
import { ServiceApi } from '../../shared/service-api.js';
import { ServiceFunction } from '../../shared/service-function.js';

/** Stands in for the Google client secret in the template; the workflow replaces it in Cognito. */
export const GOOGLE_SECRET_PLACEHOLDER = 'set-by-workflow';

export const googleSecretRoleName = (config: Config) => `${config.prefix}-google-secret`;

export interface IdentityStackProps extends StackProps {
  config: Config;
}

/**
 * Identity service: who the player is. Owns the Cognito user pool, the
 * managed sign-in pages and the web client. Other services only see a JWT
 * (verified by API Gateway) and its `sub`; none of them call Cognito.
 *
 * Account deletion: the game first calls each service's `DELETE /v1/me`
 * (their data), then deletes the user with Cognito's DeleteUser and the
 * player's own access token, so no service calls another.
 * With Google on, it also joins Google to email accounts (linking.ts): a
 * pre sign-up trigger links matching addresses at Google's first sign-in,
 * and `POST /v1/account/link` merges accounts that already exist apart
 * (publishing `AccountsMerged` so saves and commerce move the data).
 * Later (not built yet): the `UserDeleted` event.
 */
export class IdentityStack extends Stack {
  constructor(scope: Construct, id: string, props: IdentityStackProps) {
    super(scope, id, props);
    const { config } = props;
    const prod = config.stage === 'prod';

    const pool = new UserPool(this, 'Users', {
      userPoolName: `${config.prefix}-users`,
      featurePlan: FeaturePlan.LITE, // free tier; no Plus threat protection
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      keepOriginal: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      // NIST 800-63B style: length, not composition rules (ADR 0004).
      passwordPolicy: {
        minLength: 8,
        requireLowercase: false,
        requireUppercase: false,
        requireDigits: false,
        requireSymbols: false,
        tempPasswordValidity: Duration.days(3),
      },
      accountRecovery: AccountRecovery.EMAIL_ONLY, // never SMS: billed per message
      // Cognito's built-in email sender: free, ~50/day. Move to SES only if hit.
      deletionProtection: prod,
      removalPolicy: dataRemovalPolicy(config),
    });

    const providers = [UserPoolClientIdentityProvider.COGNITO];
    let google: UserPoolIdentityProviderGoogle | undefined;
    if (config.googleClientId) {
      // The client secret never passes through CloudFormation or SSM: the
      // template holds a placeholder, and the deploy workflow writes the real
      // secret straight into Cognito afterwards (GitHub environment secret,
      // via the narrow role below). See README, "Google sign-in".
      google = new UserPoolIdentityProviderGoogle(this, 'Google', {
        userPool: pool,
        clientId: config.googleClientId,
        clientSecretValue: SecretValue.unsafePlainText(GOOGLE_SECRET_PLACEHOLDER),
        scopes: ['openid', 'email', 'profile'],
        // email_verified: only an address Google has checked may join an email account.
        attributeMapping: { email: ProviderAttribute.GOOGLE_EMAIL, custom: { email_verified: ProviderAttribute.other('email_verified') } },
      });
      providers.push(UserPoolClientIdentityProvider.GOOGLE);

      // The one thing the workflow may do besides deploy: replace this pool's
      // Google client secret. Only this repo's `<stage>` environment can assume
      // it, and it is limited to this pool, so the stage's deploy role needs no
      // Cognito rights (and prod's job can't touch dev's pool).
      const setter = new Role(this, 'GoogleSecretSetter', {
        roleName: googleSecretRoleName(config),
        description: `GitHub Actions (environment ${config.stage}) writes the Google client secret into this user pool`,
        maxSessionDuration: Duration.hours(1),
        assumedBy: new WebIdentityPrincipal(config.githubOidcProviderArn ?? `arn:${this.partition}:iam::${this.account}:oidc-provider/token.actions.githubusercontent.com`, {
          StringEquals: {
            'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
            'token.actions.githubusercontent.com:sub': `repo:${config.githubSubjectRepo}:environment:${config.stage}`,
          },
        }),
      });
      setter.addToPolicy(
        new PolicyStatement({ effect: Effect.ALLOW, actions: ['cognito-idp:UpdateIdentityProvider'], resources: [pool.userPoolArn] }),
      );
    }

    // Public browser client: authorization code + PKCE, no client secret.
    const web = pool.addClient('Web', {
      userPoolClientName: `${config.prefix}-web`,
      generateSecret: false,
      authFlows: {},
      oAuth: {
        flows: { authorizationCodeGrant: true },
        // COGNITO_ADMIN lets the signed-in player delete their own user
        // (DeleteUser with their access token), as the privacy page promises.
        scopes: [OAuthScope.OPENID, OAuthScope.EMAIL, OAuthScope.PROFILE, OAuthScope.COGNITO_ADMIN],
        callbackUrls: config.callbackUrls,
        logoutUrls: config.logoutUrls,
      },
      supportedIdentityProviders: providers,
      preventUserExistenceErrors: true,
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(30),
    });
    if (google) web.node.addDependency(google);

    const domain = pool.addDomain('Login', {
      cognitoDomain: { domainPrefix: config.authDomainPrefix },
      // Classic hosted UI: available on the free Lite plan. The newer managed
      // login (brandable) needs Essentials; switch both together, and only if
      // Essentials stays inside the free MAU allowance (ADR 0004).
      managedLoginVersion: ManagedLoginVersion.CLASSIC_HOSTED_UI,
    });

    if (google) this.addLinking(pool);
    // The account API: Google linking (when Google is on) and the creator page's Admin tab (ADR 0012).
    this.addAccountApi(config, pool, web.userPoolClientId);

    // Campaign studio (ADR 0007): who may make campaigns, edit the live ones, and run it all.
    // Membership is set only by the owner (`npm run studio:invite`); the groups
    // reach the studio API as the access token's `cognito:groups` claim.
    new CfnUserPoolGroup(this, 'CreatorsGroup', { userPoolId: pool.userPoolId, groupName: CREATORS_GROUP, description: 'Invited campaign creators (studio)', precedence: 20 });
    new CfnUserPoolGroup(this, 'EditorsGroup', { userPoolId: pool.userPoolId, groupName: EDITORS_GROUP, description: "Live editors: also edit the game's live campaigns (studio)", precedence: 15 });
    new CfnUserPoolGroup(this, 'OwnersGroup', { userPoolId: pool.userPoolId, groupName: OWNERS_GROUP, description: 'Admins: everything in the studio (review, approve, every draft)', precedence: 10 });

    new CfnOutput(this, 'UserPoolId', { value: pool.userPoolId, description: 'Public id; the workflow reads it to set the Google secret' });

    const publish = (id: string, parameterName: string, stringValue: string) =>
      new StringParameter(this, id, { parameterName, stringValue });
    publish('IssuerParam', params.identityIssuer(config.stage), pool.userPoolProviderUrl);
    publish('WebClientParam', params.identityWebClientId(config.stage), web.userPoolClientId);
    publish('LoginUrlParam', params.identityLoginUrl(config.stage), domain.baseUrl());
  }

  /** Google ↔ email account linking: the pre sign-up trigger. */
  private addLinking(pool: UserPool) {
    const trigger = new ServiceFunction(this, 'PreSignUp', {
      entry: fileURLToPath(new URL('./handlers/pre-sign-up.ts', import.meta.url)),
      description: 'Links Google to the email account with the same verified address',
    });
    pool.addTrigger(UserPoolOperation.PRE_SIGN_UP, trigger);
    // A separate policy, not the function's own: the pool needs the function
    // first, so the function's role can't wait for the pool (a cycle).
    new Policy(this, 'PreSignUpAccess', {
      roles: [trigger.role!],
      statements: [new PolicyStatement({ actions: ['cognito-idp:ListUsers', 'cognito-idp:AdminLinkProviderForUser'], resources: [pool.userPoolArn] })],
    });
  }

  /** The account API (construct ids unchanged since it was Google-only, so nothing deployed is replaced). */
  private addAccountApi(config: Config, pool: UserPool, webClientId: string) {

    const bus = EventBus.fromEventBusName(this, 'Bus', StringParameter.valueForStringParameter(this, params.eventBusName(config.stage)));
    const fn = new ServiceFunction(this, 'Api', {
      entry: fileURLToPath(new URL('./handlers/api.ts', import.meta.url)),
      description: 'Account API: link Google to an email account; studio people for admins',
      environment: { POOL_ID: pool.userPoolId, BUS_NAME: bus.eventBusName },
    });
    fn.addToRolePolicy(
      new PolicyStatement({
        actions: [
          'cognito-idp:AdminGetUser',
          'cognito-idp:AdminDeleteUser',
          'cognito-idp:AdminLinkProviderForUser',
          // The creator page's Admin tab (ADR 0012): studio levels are this pool's groups.
          'cognito-idp:ListUsers',
          'cognito-idp:ListUsersInGroup',
          'cognito-idp:AdminListGroupsForUser',
          'cognito-idp:AdminAddUserToGroup',
          'cognito-idp:AdminRemoveUserFromGroup',
        ],
        resources: [pool.userPoolArn],
      }),
    );
    bus.grantPutEventsTo(fn);

    // Linking happens about once per player, and admins change studio levels now and then: a low rate is plenty.
    const api = new ServiceApi(this, 'Http', { config, service: 'identity', rateLimit: 5, burstLimit: 10, jwt: { issuer: pool.userPoolProviderUrl, audience: webClientId } });
    const integration = new HttpLambdaIntegration('Lambda', fn);
    api.publicRoute('/v1/health', [HttpMethod.GET], integration);
    api.route('/v1/account/link', [HttpMethod.POST], integration);
    api.route('/v1/admin/studio/people', [HttpMethod.GET, HttpMethod.PUT], integration);
    api.route('/v1/admin/studio/people/{sub}', [HttpMethod.DELETE], integration);
    new StringParameter(this, 'ApiUrlParam', { parameterName: params.identityApiUrl(config.stage), stringValue: api.url });
    new CfnOutput(this, 'ApiUrl', { value: api.url, description: 'Account API (public); the game reads it as VITE_IDENTITY_API_URL' });
  }
}
