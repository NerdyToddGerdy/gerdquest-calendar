import { fileURLToPath } from 'node:url';
import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { BlockPublicAccess, Bucket, BucketEncryption, ObjectOwnership } from 'aws-cdk-lib/aws-s3';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { Config } from '../../shared/config.js';
import { params, sources } from '../../shared/contracts.js';
import { ServiceApi } from '../../shared/service-api.js';
import { ServiceFunction } from '../../shared/service-function.js';
import { ServiceTable } from '../../shared/service-table.js';
import { Subscription } from '../../shared/subscribe.js';

export interface CommerceStackProps extends StackProps {
  config: Config;
}

/**
 * Commerce service (#3). Step 2, date release: a private bucket of campaign
 * packs, a table of the catalog, entitlements and registered runs, and an API
 * that hands a player only the pages their run has unlocked. Checkout and
 * Stripe webhooks (step 3) join this service later.
 *
 * Pack privacy: the bucket blocks every kind of public access, takes no ACLs,
 * refuses plain HTTP, and only this service's function may read it. Packs are
 * written by `npm run pack:upload` with the owner's own AWS sign-in.
 */
export class CommerceStack extends Stack {
  constructor(scope: Construct, id: string, props: CommerceStackProps) {
    super(scope, id, props);
    const { config } = props;

    const table = new ServiceTable(this, 'Table', { config, service: 'commerce' });

    const packs = new Bucket(this, 'Packs', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
      // S3-managed keys: free (a KMS key would cost $1/month).
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // Kept even in dev: deleting a non-empty bucket needs an extra custom-resource Lambda.
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(1) }],
    });

    const fn = new ServiceFunction(this, 'Api', {
      entry: fileURLToPath(new URL('./handlers/api.ts', import.meta.url)),
      description: 'Commerce API: library, run start, date-released pages; publishing for admins',
      environment: { TABLE_NAME: table.tableName, PACK_BUCKET: packs.bucketName },
      // A cold start parses one whole pack.
      memorySize: 512,
      timeout: Duration.seconds(10),
    });
    table.grantReadWriteData(fn);
    packs.grantRead(fn, 'packs/*');
    // The creator page's admins publish packs (ADR 0012): write, never delete.
    packs.grantPut(fn, 'packs/*');

    // Two accounts became one (identity's "Link Google"): move entitlements and runs over.
    const merge = new ServiceFunction(this, 'Merge', {
      entry: fileURLToPath(new URL('./handlers/merge.ts', import.meta.url)),
      description: 'Commerce: move a merged account onto the account it joined',
      environment: { TABLE_NAME: table.tableName },
      timeout: Duration.seconds(10),
    });
    table.grantReadWriteData(merge);
    new Subscription(this, 'OnAccountsMerged', { config, source: sources.identity, detailType: 'AccountsMerged', handler: merge });

    const api = new ServiceApi(this, 'Http', { config, service: 'commerce' });
    const integration = new HttpLambdaIntegration('Lambda', fn);
    api.publicRoute('/v1/health', [HttpMethod.GET], integration);
    api.publicRoute('/v1/catalog', [HttpMethod.GET], integration);
    api.route('/v1/library', [HttpMethod.GET], integration);
    api.route('/v1/packs/{campaignId}/runs', [HttpMethod.POST], integration);
    api.route('/v1/packs/{campaignId}/pages', [HttpMethod.GET], integration);
    api.route('/v1/me', [HttpMethod.DELETE], integration);
    api.route('/v1/admin/packs', [HttpMethod.GET, HttpMethod.POST], integration);
    api.route('/v1/admin/packs/{campaignId}/archive', [HttpMethod.POST], integration);

    new StringParameter(this, 'ApiUrlParam', { parameterName: params.commerceApiUrl(config.stage), stringValue: api.url });
    new StringParameter(this, 'PackBucketParam', { parameterName: params.commercePackBucket(config.stage), stringValue: packs.bucketName });
    new StringParameter(this, 'TableParam', { parameterName: params.commerceTable(config.stage), stringValue: table.tableName });
  }
}
