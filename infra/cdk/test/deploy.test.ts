import { describe, expect, it } from 'vitest';
import { byType, synth } from './helpers.js';

// The GitHub deploy role: only the repository's environment for this stage may
// assume it, and it can only hand work to the CDK bootstrap roles.

describe.each(['dev', 'prod'])('%s deploy role', (stage) => {
  const deploy = () => synth({ stage }).find((s) => s.stack === `gerdquest-${stage}-deploy`)!;

  it('trusts only this repository’s GitHub environment for the stage', () => {
    const [, role] = byType(deploy(), 'AWS::IAM::Role')[0];
    const [statement] = role.Properties!.AssumeRolePolicyDocument.Statement;
    expect(statement.Action).toBe('sts:AssumeRoleWithWebIdentity');
    expect(statement.Condition).toEqual({
      StringEquals: {
        'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
        // Immutable subject (owner and repo ids), as this repository's tokens carry it.
        'token.actions.githubusercontent.com:sub': `repo:NerdyToddGerdy@20600559/gerdquest-calendar@1468843679:environment:${stage}`,
      },
    });
    expect(role.Properties!.MaxSessionDuration).toBe(3600);
  });

  it('can only assume the CDK bootstrap roles', () => {
    const policies = byType(deploy(), 'AWS::IAM::Policy');
    const statements = policies.flatMap(([, p]) => p.Properties!.PolicyDocument.Statement);
    expect(statements).toHaveLength(1);
    expect(statements[0].Action).toEqual(['sts:AssumeRole', 'sts:TagSession']);
    expect(JSON.stringify(statements[0].Resource)).toContain(':role/cdk-hnb659fds-*-');
    expect(byType(deploy(), 'AWS::IAM::ManagedPolicy')).toEqual([]);
    expect(JSON.stringify(deploy().json)).not.toContain('ManagedPolicyArns');
  });

  it('creates the OIDC provider only where this stage owns it', () => {
    // Shared account: dev creates the account's provider, prod points at it.
    expect(byType(deploy(), 'AWS::IAM::OIDCProvider')).toHaveLength(stage === 'dev' ? 1 : 0);
    const own = synth({ stage, sharedAccount: 'false' }).find((x) => x.stack === `gerdquest-${stage}-deploy`)!;
    expect(byType(own, 'AWS::IAM::OIDCProvider')).toHaveLength(1);
    if (stage === 'prod') {
      const [, role] = byType(deploy(), 'AWS::IAM::Role')[0];
      expect(JSON.stringify(role.Properties!.AssumeRolePolicyDocument)).toContain(':oidc-provider/token.actions.githubusercontent.com');
    }
    const existing = synth({ stage, githubOidcProviderArn: 'arn:aws:iam::111111111111:oidc-provider/token.actions.githubusercontent.com' });
    const s = existing.find((x) => x.stack === `gerdquest-${stage}-deploy`)!;
    expect(byType(s, 'AWS::IAM::OIDCProvider')).toEqual([]);
  });
});
