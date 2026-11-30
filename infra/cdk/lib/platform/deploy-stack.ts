import { Duration, Stack, type StackProps } from 'aws-cdk-lib';
import { Effect, OidcProviderNative, PolicyStatement, Role, WebIdentityPrincipal } from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';
import type { Config } from '../shared/config.js';

export interface DeployStackProps extends StackProps {
  config: Config;
}

const GITHUB_ISSUER = 'token.actions.githubusercontent.com';

/**
 * How GitHub Actions deploys this stage without any stored AWS key: the
 * workflow gets a short-lived OIDC token from GitHub, and AWS trades it for
 * this role's credentials for one hour.
 *
 * Only a job in the repository's `<stage>` GitHub environment can assume it
 * (that environment allows only `main` and needs the owner's approval). The
 * role itself can do one thing: assume the CDK bootstrap roles, which is all
 * `cdk deploy` needs. It cannot read data, secrets or anything else.
 */
export class DeployStack extends Stack {
  readonly role: Role;

  constructor(scope: Construct, id: string, props: DeployStackProps) {
    super(scope, id, props);
    const { config } = props;

    // An account has one provider per URL: the owning stage makes it, the other
    // stage (shared account) points at it by its fixed ARN.
    const providerArn =
      config.githubOidcProviderArn ??
      (config.ownsOidcProvider
        ? new OidcProviderNative(this, 'GitHubOidc', { url: `https://${GITHUB_ISSUER}`, clientIds: ['sts.amazonaws.com'] }).oidcProviderArn
        : `arn:${this.partition}:iam::${this.account}:oidc-provider/${GITHUB_ISSUER}`);

    this.role = new Role(this, 'GitHubDeploy', {
      roleName: `${config.prefix}-github-deploy`,
      description: `GitHub Actions (${config.githubRepo}, environment ${config.stage}) runs cdk deploy`,
      maxSessionDuration: Duration.hours(1),
      assumedBy: new WebIdentityPrincipal(providerArn, {
        StringEquals: {
          [`${GITHUB_ISSUER}:aud`]: 'sts.amazonaws.com',
          [`${GITHUB_ISSUER}:sub`]: `repo:${config.githubSubjectRepo}:environment:${config.stage}`,
        },
      }),
    });

    // The CDK bootstrap roles (deploy, file publishing, lookup) do the work.
    this.role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['sts:AssumeRole', 'sts:TagSession'],
        resources: [`arn:${this.partition}:iam::${this.account}:role/cdk-hnb659fds-*-${this.account}-${this.region}`],
      }),
    );
  }
}
