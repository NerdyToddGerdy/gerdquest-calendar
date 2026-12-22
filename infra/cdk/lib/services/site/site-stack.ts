import { readFileSync } from 'node:fs';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { Certificate, CertificateValidation } from 'aws-cdk-lib/aws-certificatemanager';
import {
  AllowedMethods,
  CachePolicy,
  Distribution,
  Function as CfFunction,
  FunctionCode,
  FunctionEventType,
  FunctionRuntime,
  HeadersFrameOption,
  HeadersReferrerPolicy,
  HttpVersion,
  PriceClass,
  ResponseHeadersPolicy,
  SecurityPolicyProtocol,
  ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { Effect, PolicyStatement, Role, WebIdentityPrincipal } from 'aws-cdk-lib/aws-iam';
import { AaaaRecord, ARecord, HostedZone, RecordTarget } from 'aws-cdk-lib/aws-route53';
import { CloudFrontTarget } from 'aws-cdk-lib/aws-route53-targets';
import { BlockPublicAccess, Bucket, BucketEncryption, ObjectOwnership } from 'aws-cdk-lib/aws-s3';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { Config } from '../../shared/config.js';
import { params } from '../../shared/contracts.js';
import { assetsOrigin, contentSecurityPolicy, siteOrigins } from './csp.mjs';

export interface SiteStackProps extends StackProps {
  config: Config;
}

/** The public settings the stage's site is built with: the hosts its pages call. */
const siteEnv = (stage: Config['stage']) => readFileSync(new URL(`../../../../../${stage === 'prod' ? '.env.production' : '.env.development'}`, import.meta.url), 'utf8');

const GITHUB_ISSUER = 'token.actions.githubusercontent.com';

/**
 * Viewer request: the site is plain files, so a folder address serves its
 * index.html (`/play/` → `/play/index.html`, `/play` → `/play/`).
 */
const INDEX_FUNCTION = `
function handler(event) {
  var r = event.request;
  var uri = r.uri;
  if (uri.endsWith('/')) {
    r.uri = uri + 'index.html';
  } else if (uri.lastIndexOf('.') < uri.lastIndexOf('/')) {
    var q = Object.keys(r.querystring).map(function (k) { var v = r.querystring[k].value; return v ? k + '=' + v : k; }).join('&');
    return { statusCode: 301, statusDescription: 'Moved Permanently', headers: { location: { value: uri + '/' + (q ? '?' + q : '') } } };
  }
  return r;
}
`;

/**
 * The static site (the game, the creator page, the landing and legal pages)
 * at its own address (ADR 0008): a private bucket behind CloudFront, a free
 * certificate, and one record in the owner's existing zone. Pay per request,
 * inside CloudFront's always-free tier at this size.
 *
 * The FE deploy (prod: pages.yml; dev: site-dev.yml) uploads the build with
 * a role that can only write to this bucket and invalidate this distribution,
 * and only from the stage's GitHub environment (`github-pages`, main only;
 * `dev`, the dev branch only).
 */
export class SiteStack extends Stack {
  constructor(scope: Construct, id: string, props: SiteStackProps) {
    super(scope, id, props);
    const { config } = props;
    const { site } = config;

    const zone = HostedZone.fromHostedZoneAttributes(this, 'Zone', { hostedZoneId: site.zoneId, zoneName: site.zoneName });
    // Free (public, not exportable). CloudFront needs it in us-east-1, where the stacks deploy.
    const certificate = new Certificate(this, 'Certificate', {
      domainName: site.domain,
      validation: CertificateValidation.fromDns(zone),
    });

    const bucket = new Bucket(this, 'Files', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(1) }],
    });

    // What GitHub Pages couldn't send (ADR 0002): HSTS and the basic hardening headers.
    const env = siteEnv(config.stage);
    const images = assetsOrigin(env);
    const csp = contentSecurityPolicy({ connect: siteOrigins(env), images: images ? [images] : [] });
    const headers = new ResponseHeadersPolicy(this, 'Headers', {
      comment: `${config.prefix} site security headers`,
      securityHeadersBehavior: {
        contentSecurityPolicy: { contentSecurityPolicy: csp, override: true },
        strictTransportSecurity: { accessControlMaxAge: Duration.days(365), includeSubdomains: false, override: true },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: HeadersFrameOption.SAMEORIGIN, override: true },
        referrerPolicy: { referrerPolicy: HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
      },
      // The dev site stays out of search results, whatever robots.txt says.
      ...(site.noindex ? { customHeadersBehavior: { customHeaders: [{ header: 'X-Robots-Tag', value: 'noindex, nofollow', override: true }] } } : {}),
    });

    const index = new CfFunction(this, 'FolderIndex', {
      comment: 'Serve index.html for folder addresses',
      runtime: FunctionRuntime.JS_2_0,
      code: FunctionCode.fromInline(INDEX_FUNCTION),
    });

    const cdn = new Distribution(this, 'Cdn', {
      comment: `${config.prefix} site (${site.domain})`,
      domainNames: [site.domain],
      certificate,
      minimumProtocolVersion: SecurityPolicyProtocol.TLS_V1_2_2021,
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        // Freshness comes from each file's Cache-Control (set by the FE deploy):
        // hashed assets for a year, pages and the service worker revalidated.
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: headers,
        functionAssociations: [{ function: index, eventType: FunctionEventType.VIEWER_REQUEST }],
        compress: true,
      },
      // A missing file is 403 from a private bucket: both show the site's 404 page.
      errorResponses: [403, 404].map((httpStatus) => ({ httpStatus, responseHttpStatus: 404, responsePagePath: '/404.html', ttl: Duration.minutes(1) })),
      priceClass: PriceClass.PRICE_CLASS_100,
      httpVersion: HttpVersion.HTTP2_AND_3,
    });

    // The only records this repo adds to the zone: the site's own name.
    const target = RecordTarget.fromAlias(new CloudFrontTarget(cdn));
    new ARecord(this, 'Record', { zone, recordName: site.domain, target });
    new AaaaRecord(this, 'RecordIpv6', { zone, recordName: site.domain, target });

    // The FE deploy's role: upload this site, invalidate its cache; nothing else.
    const providerArn = config.githubOidcProviderArn ?? `arn:${this.partition}:iam::${this.account}:oidc-provider/${GITHUB_ISSUER}`;
    const deployer = new Role(this, 'SiteDeploy', {
      roleName: `${config.prefix}-site-deploy`,
      description: `GitHub Actions (${config.githubRepo}, environment ${site.deployEnvironment}) uploads the site`,
      maxSessionDuration: Duration.hours(1),
      assumedBy: new WebIdentityPrincipal(providerArn, {
        StringEquals: {
          [`${GITHUB_ISSUER}:aud`]: 'sts.amazonaws.com',
          [`${GITHUB_ISSUER}:sub`]: `repo:${config.githubSubjectRepo}:environment:${site.deployEnvironment}`,
        },
      }),
    });
    bucket.grantReadWrite(deployer);
    bucket.grantDelete(deployer);
    deployer.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['cloudfront:CreateInvalidation', 'cloudfront:GetInvalidation'],
        resources: [`arn:${this.partition}:cloudfront::${this.account}:distribution/${cdn.distributionId}`],
      }),
    );

    const url = `https://${site.domain}/`;
    const publish = (pid: string, parameterName: string, stringValue: string) => new StringParameter(this, pid, { parameterName, stringValue });
    publish('BucketParam', params.siteBucket(config.stage), bucket.bucketName);
    publish('DistributionParam', params.siteDistributionId(config.stage), cdn.distributionId);
    publish('UrlParam', params.siteUrl(config.stage), url);

    new CfnOutput(this, 'Url', { value: url, description: 'The site' });
    new CfnOutput(this, 'CdnDomain', { value: cdn.distributionDomainName, description: 'The distribution, to test before the record resolves' });
    new CfnOutput(this, 'Bucket', { value: bucket.bucketName, description: 'FE deploy: SITE_BUCKET' });
    new CfnOutput(this, 'DistributionId', { value: cdn.distributionId, description: 'FE deploy: SITE_DISTRIBUTION_ID' });
    new CfnOutput(this, 'DeployRoleArn', { value: deployer.roleArn, description: 'FE deploy: SITE_DEPLOY_ROLE_ARN' });
  }
}
