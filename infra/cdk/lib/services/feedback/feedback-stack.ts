import { fileURLToPath } from 'node:url';
import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { Config } from '../../shared/config.js';
import { params } from '../../shared/contracts.js';
import { ServiceApi } from '../../shared/service-api.js';
import { ServiceFunction } from '../../shared/service-function.js';
import { ServiceTable } from '../../shared/service-table.js';

export interface FeedbackStackProps extends StackProps {
  config: Config;
}

/**
 * Feedback service: the public endpoint behind Settings → Feedback. Owns its
 * table; keeps messages 90 days (TTL). Anonymous unless the player chose to
 * include an email. Read only by the owner (`npm run feedback`).
 */
export class FeedbackStack extends Stack {
  constructor(scope: Construct, id: string, props: FeedbackStackProps) {
    super(scope, id, props);
    const { config } = props;

    // No PITR: messages expire after 90 days anyway, and a backup would keep
    // copies of the emails some players included for longer than promised.
    const table = new ServiceTable(this, 'Table', { config, service: 'feedback', timeToLiveAttribute: 'ttl', pointInTimeRecovery: false });

    const fn = new ServiceFunction(this, 'Api', {
      entry: fileURLToPath(new URL('./handlers/submit.ts', import.meta.url)),
      description: 'Feedback: validate a message, count it against the daily cap, store it',
      memorySize: 128,
      environment: { TABLE_NAME: table.tableName, ALLOWED_ORIGINS: config.webOrigins.join(',') },
    });
    // Write-only: the function can store messages but never read them back.
    table.grant(fn, 'dynamodb:UpdateItem', 'dynamodb:PutItem');

    // 1 request/s sustained (bursts of 5) is far more than people write, and caps a flood's cost at pennies.
    const api = new ServiceApi(this, 'Http', { config, service: 'feedback', publicOnly: true, rateLimit: 1, burstLimit: 5 });
    api.publicRoute('/v1/feedback', [HttpMethod.POST], new HttpLambdaIntegration('Lambda', fn));

    new StringParameter(this, 'ApiUrlParam', { parameterName: params.feedbackApiUrl(config.stage), stringValue: api.url });
    new CfnOutput(this, 'ApiUrl', { value: api.url, description: 'Feedback API (public); the game reads it as VITE_FEEDBACK_URL' });
  }
}
