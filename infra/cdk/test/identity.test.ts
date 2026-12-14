import { describe, expect, it } from 'vitest';
import { GOOGLE_SECRET_PLACEHOLDER } from '../lib/services/identity/identity-stack.js';
import { byType, synth } from './helpers.js';

const identity = (ctx: Record<string, string>) => synth(ctx).find((s) => s.stack.endsWith('-identity'))!;

describe('identity service', () => {
  it('has a public PKCE web client: no secret, code flow only, site callback', () => {
    const [[, c]] = byType(identity({ stage: 'prod' }), 'AWS::Cognito::UserPoolClient');
    const p = c.Properties!;
    expect(p.GenerateSecret).toBe(false);
    expect(p.AllowedOAuthFlows).toEqual(['code']);
    // The site's address (ADR 0008), and the old one while players move over.
    expect(p.CallbackURLs).toEqual([
      'https://calendar.nerdygerdy.net/play/',
      'https://calendar.nerdygerdy.net/create/',
      'https://nerdytoddgerdy.github.io/gerdquest-calendar/play/',
      'https://nerdytoddgerdy.github.io/gerdquest-calendar/create/',
    ]);
    expect(p.LogoutURLs).toEqual(p.CallbackURLs);
    expect(p.SupportedIdentityProviders).toEqual(['COGNITO']);
    expect(p.PreventUserExistenceErrors).toBe('ENABLED');
    // Players delete their own account (privacy page): DeleteUser needs this scope.
    expect(p.AllowedOAuthScopes).toContain('aws.cognito.signin.user.admin');
  });

  it('allows localhost only in dev', () => {
    const [[, c]] = byType(identity({ stage: 'dev' }), 'AWS::Cognito::UserPoolClient');
    expect(c.Properties!.CallbackURLs).toContain('http://localhost:5173/play/');
    expect(c.Properties!.CallbackURLs).toContain('https://dev.calendar.nerdygerdy.net/play/');
    expect(c.Properties!.CallbackURLs).not.toContain('https://calendar.nerdygerdy.net/play/');
  });

  it('uses a length-only password policy', () => {
    const [[, pool]] = byType(identity({ stage: 'dev' }), 'AWS::Cognito::UserPool');
    expect(pool.Properties!.Policies.PasswordPolicy).toMatchObject({
      MinimumLength: 8,
      RequireLowercase: false,
      RequireUppercase: false,
      RequireNumbers: false,
      RequireSymbols: false,
    });
  });

  it('adds Google only when a client id is given, with a placeholder instead of the secret', () => {
    expect(byType(identity({ stage: 'dev' }), 'AWS::Cognito::UserPoolIdentityProvider')).toEqual([]);
    expect(byType(identity({ stage: 'dev' }), 'AWS::IAM::Role').filter(([id]) => id.startsWith('GoogleSecretSetter'))).toEqual([]);
    const s = identity({ stage: 'dev', googleClientId: 'example.apps.googleusercontent.com' });
    const [[, idp]] = byType(s, 'AWS::Cognito::UserPoolIdentityProvider');
    expect(idp.Properties!.ProviderName).toBe('Google');
    // No SSM parameter or Ref feeds the secret: CloudFormation never sees it.
    expect(idp.Properties!.ProviderDetails.client_secret).toBe(GOOGLE_SECRET_PLACEHOLDER);
    expect(JSON.stringify(s.json)).not.toContain('google-client-secret');
    // The only SSM value resolved into the stack is the (public) event bus name, for linking.
    const resolved = Object.entries((s.json as { Parameters?: Record<string, { Default?: string }> }).Parameters ?? {}).filter(([k]) => k !== 'BootstrapVersion');
    expect(resolved.map(([, p]) => p.Default)).toEqual(['/gerdquest/dev/platform/event-bus-name']);
    const [[, c]] = byType(s, 'AWS::Cognito::UserPoolClient');
    expect(c.Properties!.SupportedIdentityProviders).toEqual(['COGNITO', 'Google']);
  });

  it.each(['dev', 'prod'])('%s: the Google secret role updates only this pool, only from its own environment', (stage) => {
    const s = identity({ stage, googleClientId: 'example.apps.googleusercontent.com' });
    const [[, role]] = byType(s, 'AWS::IAM::Role').filter(([id]) => id.startsWith('GoogleSecretSetter'));
    expect(role.Properties!.RoleName).toBe(`gerdquest-${stage}-google-secret`);
    const trust = JSON.stringify(role.Properties!.AssumeRolePolicyDocument);
    expect(trust).toContain(`:environment:${stage}"`);
    expect(trust).toContain('sts.amazonaws.com');
    const [[, policy]] = byType(s, 'AWS::IAM::Policy').filter(([id]) => id.startsWith('GoogleSecretSetter'));
    const statements = policy.Properties!.PolicyDocument.Statement;
    expect(statements).toHaveLength(1);
    expect(statements[0].Action).toBe('cognito-idp:UpdateIdentityProvider');
    expect(statements[0].Resource).toEqual({ 'Fn::GetAtt': [expect.stringMatching(/^Users/), 'Arn'] }); // this pool only, no wildcard
  });

  it('prints the pool id (public) for the workflow', () => {
    expect(identity({ stage: 'dev' }).json.Outputs).toHaveProperty('UserPoolId');
  });
});
