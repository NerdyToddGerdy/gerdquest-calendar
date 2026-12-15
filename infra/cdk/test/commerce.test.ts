import { describe, expect, it } from 'vitest';
import { byType, synth } from './helpers.js';

// Commerce stack (#3, step 2): the pack bucket must stay private, and only the
// commerce function may read packs (never write them).
const commerce = (stage = 'dev') => synth({ stage }).find((s) => s.stack.endsWith('-commerce'))!;

describe.each(['dev', 'prod'])('commerce stack (%s)', (stage) => {
  it('keeps the pack bucket private: no public access, no ACLs, SSL only, encrypted', () => {
    const [[id, b]] = byType(commerce(stage), 'AWS::S3::Bucket');
    expect(b.Properties!.PublicAccessBlockConfiguration).toEqual({ BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true });
    expect(b.Properties!.OwnershipControls).toEqual({ Rules: [{ ObjectOwnership: 'BucketOwnerEnforced' }] });
    expect(b.Properties!.BucketEncryption.ServerSideEncryptionConfiguration[0].ServerSideEncryptionByDefault.SSEAlgorithm).toBe('AES256');
    expect(b.Properties!.WebsiteConfiguration).toBeUndefined();
    expect(b.DeletionPolicy).toBe('Retain');
    const [[, policy]] = byType(commerce(stage), 'AWS::S3::BucketPolicy');
    const statements = policy.Properties!.PolicyDocument.Statement as { Effect: string; Principal: unknown; Condition?: unknown }[];
    expect(statements).toContainEqual(expect.objectContaining({ Effect: 'Deny', Condition: { Bool: { 'aws:SecureTransport': 'false' } } }));
    // Nothing in the bucket policy allows anyone in.
    expect(statements.filter((s) => s.Effect === 'Allow')).toEqual([]);
    expect(id).toBeTruthy();
  });

  it('lets its function read and add packs/* (admins publish, ADR 0012), and nothing deletes from the bucket', () => {
    const policies = byType(commerce(stage), 'AWS::IAM::Policy').flatMap(([, p]) => p.Properties!.PolicyDocument.Statement as { Action: string | string[]; Resource: unknown }[]);
    const s3 = policies.filter((s) => [s.Action].flat().some((a) => a.startsWith('s3:')));
    expect(s3.length).toBeGreaterThan(0);
    for (const s of s3) {
      for (const a of [s.Action].flat()) expect(a, JSON.stringify(s.Action)).toMatch(/^s3:(GetObject\*|GetBucket\*|List\*|PutObject|PutObjectLegalHold|PutObjectRetention|PutObjectTagging|PutObjectVersionTagging|Abort\*)$/);
    }
    expect(JSON.stringify(s3)).toContain('/packs/*');
  });

  it('puts every route but health and the public catalog behind the JWT authorizer', () => {
    const routes = byType(commerce(stage), 'AWS::ApiGatewayV2::Route').map(([, r]) => r.Properties!);
    expect(routes.map((r) => r.RouteKey).sort()).toEqual([
      'DELETE /v1/me',
      'GET /v1/admin/packs',
      'GET /v1/catalog',
      'GET /v1/health',
      'GET /v1/library',
      'GET /v1/packs/{campaignId}/pages',
      'POST /v1/admin/packs',
      'POST /v1/admin/packs/{campaignId}/archive',
      'POST /v1/packs/{campaignId}/runs',
    ]);
    const open = new Set(['GET /v1/health', 'GET /v1/catalog']);
    for (const r of routes) expect(r.AuthorizationType ?? 'NONE', r.RouteKey).toBe(open.has(r.RouteKey) ? 'NONE' : 'JWT');
  });

  it('publishes its API URL, bucket and table through SSM', () => {
    const names = byType(commerce(stage), 'AWS::SSM::Parameter').map(([, p]) => p.Properties!.Name);
    expect(names.sort()).toEqual([`/gerdquest/${stage}/commerce/api-url`, `/gerdquest/${stage}/commerce/pack-bucket`, `/gerdquest/${stage}/commerce/table`]);
  });
});
