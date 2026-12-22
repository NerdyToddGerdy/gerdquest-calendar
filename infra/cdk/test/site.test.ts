import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { byType, synth } from './helpers.js';

// The hosted site (ADR 0008): calendar.nerdygerdy.net on CloudFront, and
// dev.calendar.nerdygerdy.net for the dev stage.

const siteOf = (stage: string) => synth({ stage }).find((s) => s.stack === `gerdquest-${stage}-site`)!;
const site = siteOf('prod');
const dev = siteOf('dev');
const one = (type: string) => {
  const found = byType(site, type);
  expect(found, type).toHaveLength(1);
  return found[0]![1].Properties!;
};

describe('site stack', () => {
  it('gives dev its own address, kept out of search engines, uploaded only from the dev environment', () => {
    const [[, cert]] = byType(dev, 'AWS::CertificateManager::Certificate');
    expect(cert.Properties!.DomainName).toBe('dev.calendar.nerdygerdy.net');
    const names = byType(dev, 'AWS::Route53::RecordSet').map(([, r]) => r.Properties!.Name);
    expect(names).toEqual(['dev.calendar.nerdygerdy.net.', 'dev.calendar.nerdygerdy.net.']);
    const [[, h]] = byType(dev, 'AWS::CloudFront::ResponseHeadersPolicy');
    expect(h.Properties!.ResponseHeadersPolicyConfig.CustomHeadersConfig.Items).toEqual([{ Header: 'X-Robots-Tag', Value: 'noindex, nofollow', Override: true }]);
    const [[, role]] = byType(dev, 'AWS::IAM::Role');
    expect(role.Properties!.AssumeRolePolicyDocument.Statement[0].Condition.StringEquals['token.actions.githubusercontent.com:sub']).toMatch(/:environment:dev$/);
  });

  it('lets search engines index the prod site', () => {
    expect(one('AWS::CloudFront::ResponseHeadersPolicy').ResponseHeadersPolicyConfig.CustomHeadersConfig).toBeUndefined();
  });

  it('serves calendar.nerdygerdy.net over HTTPS with a free DNS-checked certificate', () => {
    const cert = one('AWS::CertificateManager::Certificate');
    expect(cert.DomainName).toBe('calendar.nerdygerdy.net');
    expect(cert.ValidationMethod).toBe('DNS');
    const d = one('AWS::CloudFront::Distribution').DistributionConfig;
    expect(d.Aliases).toEqual(['calendar.nerdygerdy.net']);
    expect(d.DefaultCacheBehavior.ViewerProtocolPolicy).toBe('redirect-to-https');
    expect(d.ViewerCertificate.MinimumProtocolVersion).toBe('TLSv1.2_2021');
    expect(d.PriceClass).toBe('PriceClass_100');
    expect(d.DefaultRootObject).toBe('index.html');
  });

  it('adds only the site\'s own name to the existing zone, never the main domain', () => {
    const records = [...byType(site, 'AWS::Route53::RecordSet')].map(([, r]) => r.Properties!);
    expect(records.map((r) => [r.Name, r.Type, r.HostedZoneId])).toEqual([
      ['calendar.nerdygerdy.net.', 'A', 'Z2FRBE45DCA9U9'],
      ['calendar.nerdygerdy.net.', 'AAAA', 'Z2FRBE45DCA9U9'],
    ]);
    expect(byType(site, 'AWS::Route53::HostedZone')).toEqual([]);
  });

  it('keeps the bucket private, behind CloudFront only', () => {
    const b = one('AWS::S3::Bucket');
    expect(b.PublicAccessBlockConfiguration).toEqual({ BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true });
    expect(byType(site, 'AWS::CloudFront::OriginAccessControl')).toHaveLength(1);
  });

  it('sends HSTS and the basic hardening headers', () => {
    const h = one('AWS::CloudFront::ResponseHeadersPolicy').ResponseHeadersPolicyConfig.SecurityHeadersConfig;
    expect(h.StrictTransportSecurity.AccessControlMaxAgeSec).toBe(31536000);
    expect(h.ContentTypeOptions.Override).toBe(true);
    expect(h.ReferrerPolicy.ReferrerPolicy).toBe('strict-origin-when-cross-origin');
  });

  it.each(['dev', 'prod'])('lets %s pages run only their own scripts, and call only the hosts that stage is built with', (stage) => {
    const stack = synth({ stage }).find((s) => byType(s, 'AWS::CloudFront::Function').length)!;
    const [[, policy]] = byType(stack, 'AWS::CloudFront::ResponseHeadersPolicy');
    const csp: string = policy.Properties!.ResponseHeadersPolicyConfig.SecurityHeadersConfig.ContentSecurityPolicy.ContentSecurityPolicy;
    const rule = (name: string) => csp.split('; ').find((r) => r.startsWith(`${name} `))!;
    expect(rule('script-src')).toBe("script-src 'self'");
    expect(csp).not.toContain('*');
    const env = readFileSync(new URL(`../../../.env.${stage === 'prod' ? 'production' : 'development'}`, import.meta.url), 'utf8');
    const urls = [...env.matchAll(/^VITE_\w+=(https:\S+)/gm)].map((m) => new URL(m[1]!).origin);
    expect(urls.length).toBeGreaterThan(5);
    for (const u of urls) expect(rule('connect-src').split(' ')).toContain(u);
    expect(rule('connect-src')).toContain('https://cognito-idp.us-east-1.amazonaws.com');
    expect(rule('img-src')).toContain(env.match(/^VITE_ASSETS_URL=(\S+)/m)![1]);
  });

  it('lets only the main-branch Pages environment upload, and only to this site', () => {
    const roles = byType(site, 'AWS::IAM::Role').map(([, r]) => r.Properties!);
    expect(roles).toHaveLength(1);
    const trust = roles[0]!.AssumeRolePolicyDocument.Statement[0].Condition.StringEquals;
    expect(trust['token.actions.githubusercontent.com:sub']).toBe('repo:NerdyToddGerdy@20600559/gerdquest-calendar@1468843679:environment:github-pages');
    const actions = byType(site, 'AWS::IAM::Policy')
      .flatMap(([, p]) => p.Properties!.PolicyDocument.Statement)
      .flatMap((st: { Action: string | string[] }) => [st.Action].flat());
    expect(actions.every((a: string) => a.startsWith('s3:') || a.startsWith('cloudfront:'))).toBe(true);
  });

  it('publishes where the FE deploy uploads to', () => {
    const names = byType(site, 'AWS::SSM::Parameter').map(([, r]) => r.Properties!.Name).sort();
    expect(names).toEqual(['/gerdquest/prod/site/bucket', '/gerdquest/prod/site/distribution-id', '/gerdquest/prod/site/url']);
  });

  it('serves folder addresses from their index.html', async () => {
    const code = one('AWS::CloudFront::Function').FunctionCode as string;
    const handler = new Function(`${code}; return handler;`)() as (e: unknown) => { uri?: string; statusCode?: number; headers?: { location: { value: string } } };
    const req = (uri: string, querystring: Record<string, { value: string }> = {}) => ({ request: { uri, querystring } });
    expect(handler(req('/play/')).uri).toBe('/play/index.html');
    expect(handler(req('/sw.js')).uri).toBe('/sw.js');
    const moved = handler(req('/play', { stay: { value: '' } }));
    expect([moved.statusCode, moved.headers!.location.value]).toEqual([301, '/play/?stay']);
  });
});
