import { fileURLToPath } from 'node:url';
import { Duration, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { Config } from '../../shared/config.js';
import { params, sources } from '../../shared/contracts.js';
import { ServiceApi } from '../../shared/service-api.js';
import { ServiceFunction } from '../../shared/service-function.js';
import { ServiceTable } from '../../shared/service-table.js';
import { Subscription } from '../../shared/subscribe.js';

export interface AnalyticsStackProps extends StackProps {
  config: Config;
}

/**
 * Analytics service (#21): a public endpoint that adds 1 to a daily counter.
 * Owns its table. The counters hold no identifier of any kind (see api-types/analytics);
 * the one exception is who owns each published campaign, a creator account id (ADR 0013).
 */
export class AnalyticsStack extends Stack {
  constructor(scope: Construct, id: string, props: AnalyticsStackProps) {
    super(scope, id, props);
    const { config } = props;

    // No PITR in any stage: these are disposable counters, so a point-in-time
    // backup would only add cost. Prod still can't be deleted by accident.
    const table = new ServiceTable(this, 'Table', { config, service: 'analytics', timeToLiveAttribute: 'ttl', pointInTimeRecovery: false });

    const fn = new ServiceFunction(this, 'Api', {
      entry: fileURLToPath(new URL('./handlers/events.ts', import.meta.url)),
      description: 'Analytics: validate an event and add 1 to its daily counter',
      memorySize: 128,
      environment: { TABLE_NAME: table.tableName },
    });
    // Write-only: the function can add to counters but never read them back.
    table.grant(fn, 'dynamodb:UpdateItem');

    // The creator page (ADR 0012, 0013): campaign totals, for admins (all) and
    // creators (their own). Its own function: it may only read, while the public counter may only add.
    const admin = new ServiceFunction(this, 'Admin', {
      entry: fileURLToPath(new URL('./handlers/admin.ts', import.meta.url)),
      description: 'Analytics: campaign totals for admins and creators (creator page)',
      memorySize: 256,
      timeout: Duration.seconds(10),
      environment: { TABLE_NAME: table.tableName },
    });
    table.grant(admin, 'dynamodb:Query');

    // Who owns each published campaign, as the studio announces it (ADR 0013).
    const owners = new ServiceFunction(this, 'Owners', {
      entry: fileURLToPath(new URL('./handlers/owners.ts', import.meta.url)),
      description: 'Analytics: record who owns a published campaign (CampaignOwnerSet)',
      memorySize: 128,
      environment: { TABLE_NAME: table.tableName },
    });
    table.grant(owners, 'dynamodb:PutItem', 'dynamodb:DeleteItem');
    new Subscription(this, 'OnCampaignOwnerSet', { config, source: sources.studio, detailType: 'CampaignOwnerSet', handler: owners });

    // 5 requests/s sustained caps the worst case (an abuser) at a few dollars a month.
    // Posting events stays public; the admin route needs a signed-in admin.
    const api = new ServiceApi(this, 'Http', { config, service: 'analytics', rateLimit: 5, burstLimit: 10 });
    api.publicRoute('/v1/events', [HttpMethod.POST], new HttpLambdaIntegration('Lambda', fn));
    const totals = new HttpLambdaIntegration('AdminLambda', admin);
    api.route('/v1/admin/campaigns', [HttpMethod.GET], totals);
    api.route('/v1/creator/campaigns', [HttpMethod.GET], totals);

    new StringParameter(this, 'ApiUrlParam', { parameterName: params.analyticsApiUrl(config.stage), stringValue: api.url });
  }
}
