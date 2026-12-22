import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { AllowedMethods, CachePolicy, Distribution, HttpVersion, PriceClass, ViewerProtocolPolicy } from 'aws-cdk-lib/aws-cloudfront';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { EventBus } from 'aws-cdk-lib/aws-events';
import { BlockPublicAccess, Bucket, BucketEncryption, ObjectOwnership } from 'aws-cdk-lib/aws-s3';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { Config } from '../../shared/config.js';
import { params, sources } from '../../shared/contracts.js';
import { ServiceApi } from '../../shared/service-api.js';
import { ServiceFunction } from '../../shared/service-function.js';
import { ServiceTable } from '../../shared/service-table.js';
import { Subscription } from '../../shared/subscribe.js';

export interface StudioStackProps extends StackProps {
  config: Config;
}

/**
 * Studio service (ADR 0007): the campaign creator's backend. Invited creators
 * (the `creators` Cognito group) keep drafts of campaign packs here and upload
 * page images; owners review them. A draft can be shared with testers by
 * email; the function learns a caller's own address from Cognito with their
 * own token (GetUser), so it needs no access to the user pool. Publishing is
 * the commerce service's (the creator page calls it), so this service never
 * writes another service's data. Dev's studio sends published campaigns on to
 * prod's (CampaignPromoted, on prod's bus in the shared account), where they
 * arrive ready to publish.
 *
 * - Drafts bucket: private, like commerce's pack bucket.
 * - Assets bucket: private too, read only by CloudFront (origin access
 *   control). Images are immutable, content-hashed WebP; the game shows them
 *   from the distribution's URL (VITE_ASSETS_URL).
 */
export class StudioStack extends Stack {
  constructor(scope: Construct, id: string, props: StudioStackProps) {
    super(scope, id, props);
    const { config } = props;

    const table = new ServiceTable(this, 'Table', { config, service: 'studio' });

    const privateBucket = (name: string) =>
      new Bucket(this, name, {
        blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
        objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
        // S3-managed keys: free (a KMS key would cost $1/month, and CloudFront would need it too).
        encryption: BucketEncryption.S3_MANAGED,
        enforceSSL: true,
        // Kept even in dev: deleting a non-empty bucket needs an extra custom-resource Lambda.
        removalPolicy: RemovalPolicy.RETAIN,
        lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(1) }],
      });
    const drafts = privateBucket('Drafts');
    const assets = privateBucket('Assets');

    const cdn = new Distribution(this, 'AssetsCdn', {
      comment: `${config.prefix} campaign images`,
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(assets),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        compress: false, // WebP is already compressed
      },
      // North America and Europe edges only: the cheapest class.
      priceClass: PriceClass.PRICE_CLASS_100,
      httpVersion: HttpVersion.HTTP2_AND_3,
    });
    const assetsUrl = `https://${cdn.distributionDomainName}`;

    const bus = EventBus.fromEventBusName(this, 'Bus', StringParameter.valueForStringParameter(this, params.eventBusName(config.stage)));
    // Dev's studio sends published campaigns on to prod's (CampaignPromoted), on prod's bus: only when both share one account.
    const promoteTo = config.stage === 'dev' && config.sharedAccount ? ('prod' as const) : undefined;
    const promoteBus = promoteTo ? EventBus.fromEventBusName(this, 'PromoteBus', StringParameter.valueForStringParameter(this, params.eventBusName(promoteTo))) : undefined;
    const fn = new ServiceFunction(this, 'Api', {
      entry: fileURLToPath(new URL('./handlers/api.ts', import.meta.url)),
      description: 'Studio API: creators\' drafts, page images, review',
      environment: {
        TABLE_NAME: table.tableName,
        DRAFTS_BUCKET: drafts.bucketName,
        ASSETS_BUCKET: assets.bucketName,
        BUS_NAME: bus.eventBusName,
        STAGE: config.stage,
        ASSETS_URL: assetsUrl,
        ...(promoteTo ? { PROMOTE_TO: promoteTo, PROMOTE_BUS: promoteBus!.eventBusName } : {}),
      },
      // Checks a whole pack on every save.
      memorySize: 512,
      timeout: Duration.seconds(10),
    });
    table.grantReadWriteData(fn);
    // CampaignOwnerSet, when an admin records a publish (creator-visible analytics, ADR 0013).
    bus.grantPutEventsTo(fn);
    promoteBus?.grantPutEventsTo(fn);
    drafts.grantReadWrite(fn, 'drafts/*');
    drafts.grantDelete(fn, 'drafts/*');
    // A built-in campaign's live copy (ADR 0011): its edits are checked against it on open, save and send. Read only: studio:seed writes it.
    drafts.grantRead(fn, 'builtin/*');
    // Images are only ever added: the function can't read back or delete one.
    assets.grantPut(fn, 'img/*');

    const merge = new ServiceFunction(this, 'Merge', {
      entry: fileURLToPath(new URL('./handlers/merge.ts', import.meta.url)),
      description: 'Studio: move a merged account\'s drafts onto the account it joined',
      environment: { TABLE_NAME: table.tableName, BUS_NAME: bus.eventBusName },
      timeout: Duration.seconds(10),
    });
    table.grantReadWriteData(merge);
    bus.grantPutEventsTo(merge);
    new Subscription(this, 'OnAccountsMerged', { config, source: sources.identity, detailType: 'AccountsMerged', handler: merge });

    // Prod's studio takes campaigns sent on from dev's (CampaignPromoted): the pack from a presigned link, pictures from dev's image host.
    // It says what it did on dev's bus (CampaignPromotionResult; shared account only, like the send).
    if (config.stage === 'prod') {
      const resultBus = config.sharedAccount ? EventBus.fromEventBusName(this, 'ResultBus', StringParameter.valueForStringParameter(this, params.eventBusName('dev'))) : undefined;
      const receive = new ServiceFunction(this, 'Promote', {
        entry: fileURLToPath(new URL('./handlers/promote.ts', import.meta.url)),
        description: 'Studio: store a campaign sent on from dev, ready to publish',
        environment: {
          TABLE_NAME: table.tableName,
          DRAFTS_BUCKET: drafts.bucketName,
          ASSETS_BUCKET: assets.bucketName,
          STAGE: config.stage,
          ...(resultBus ? { RESULT_BUS: resultBus.eventBusName } : {}),
        },
        // Fetches and checks every picture the pack names (in parallel); a retry skips the ones already here.
        memorySize: 512,
        timeout: Duration.seconds(10),
      });
      table.grantReadWriteData(receive);
      drafts.grantPut(receive, 'drafts/*');
      // Replacing a copy deletes the pack it replaced.
      drafts.grantDelete(receive, 'drafts/*');
      assets.grantPut(receive, 'img/*');
      resultBus?.grantPutEventsTo(receive);
      new Subscription(this, 'OnCampaignPromoted', { config, source: sources.studio, detailType: 'CampaignPromoted', handler: receive });
    }

    // Dev's studio hears back what prod did with each campaign it sent, so the row says so.
    if (promoteTo) {
      const result = new ServiceFunction(this, 'PromoteResult', {
        entry: fileURLToPath(new URL('./handlers/promoted.ts', import.meta.url)),
        description: 'Studio: record what prod did with a campaign sent from dev',
        environment: { TABLE_NAME: table.tableName },
        memorySize: 128,
      });
      table.grantReadWriteData(result);
      new Subscription(this, 'OnCampaignPromotionResult', { config, source: sources.studio, detailType: 'CampaignPromotionResult', handler: result });
    }

    // A few creators editing: far below the default throttle.
    const api = new ServiceApi(this, 'Http', { config, service: 'studio', rateLimit: 5, burstLimit: 20 });
    const integration = new HttpLambdaIntegration('Lambda', fn);
    api.publicRoute('/v1/health', [HttpMethod.GET], integration);
    api.route('/v1/drafts', [HttpMethod.GET, HttpMethod.POST], integration);
    api.route('/v1/drafts/{id}', [HttpMethod.GET, HttpMethod.PUT, HttpMethod.DELETE], integration);
    api.route('/v1/drafts/{id}/testers', [HttpMethod.PUT], integration);
    api.route('/v1/drafts/{id}/submit', [HttpMethod.POST], integration);
    api.route('/v1/drafts/{id}/approve', [HttpMethod.POST], integration);
    api.route('/v1/drafts/{id}/return', [HttpMethod.POST], integration);
    api.route('/v1/drafts/{id}/review', [HttpMethod.POST], integration);
    api.route('/v1/drafts/{id}/published', [HttpMethod.POST], integration);
    api.route('/v1/drafts/{id}/taken-down', [HttpMethod.POST], integration);
    api.route('/v1/drafts/{id}/promote', [HttpMethod.POST], integration);
    api.route('/v1/images/{hash}', [HttpMethod.PUT], integration);
    api.route('/v1/me', [HttpMethod.DELETE], integration);
    api.route('/v1/creator-requests', [HttpMethod.POST], integration);
    api.route('/v1/creator-requests/mine', [HttpMethod.GET], integration);
    api.route('/v1/admin/creator-requests', [HttpMethod.GET], integration);
    api.route('/v1/admin/creator-requests/{sub}', [HttpMethod.PUT], integration);

    const publish = (pid: string, parameterName: string, stringValue: string) => new StringParameter(this, pid, { parameterName, stringValue });
    publish('ApiUrlParam', params.studioApiUrl(config.stage), api.url);
    publish('AssetsUrlParam', params.studioAssetsUrl(config.stage), assetsUrl);
    publish('DraftsBucketParam', params.studioDraftsBucket(config.stage), drafts.bucketName);
    publish('AssetsBucketParam', params.studioAssetsBucket(config.stage), assets.bucketName);
    publish('TableParam', params.studioTable(config.stage), table.tableName);
    new CfnOutput(this, 'ApiUrl', { value: api.url, description: 'Studio API; the creator page reads it as VITE_STUDIO_API_URL' });
    new CfnOutput(this, 'AssetsUrl', { value: assetsUrl, description: 'Campaign images; the game reads it as VITE_ASSETS_URL' });
  }
}
