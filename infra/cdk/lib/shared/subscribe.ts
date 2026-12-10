import { Duration } from 'aws-cdk-lib';
import { EventBus, Rule } from 'aws-cdk-lib/aws-events';
import { LambdaFunction } from 'aws-cdk-lib/aws-events-targets';
import type { IFunction } from 'aws-cdk-lib/aws-lambda';
import { Queue, QueueEncryption } from 'aws-cdk-lib/aws-sqs';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import type { Config } from './config.js';
import { params, type Events, type sources } from './contracts.js';

export interface SubscribeProps {
  config: Config;
  /** The publishing service's source (contracts `sources`). */
  source: (typeof sources)[keyof typeof sources];
  detailType: keyof Events;
  handler: IFunction;
}

/**
 * A service's own rule on the shared bus (ADR 0005): the publisher never
 * knows who listens. EventBridge retries for a day; what still fails waits in
 * a dead-letter queue for two weeks (an idle queue costs nothing).
 */
export class Subscription extends Construct {
  readonly deadLetters: Queue;

  constructor(scope: Construct, id: string, props: SubscribeProps) {
    super(scope, id);
    const bus = EventBus.fromEventBusName(this, 'Bus', StringParameter.valueForStringParameter(this, params.eventBusName(props.config.stage)));
    this.deadLetters = new Queue(this, 'DeadLetters', { retentionPeriod: Duration.days(14), encryption: QueueEncryption.SQS_MANAGED, enforceSSL: true });
    new Rule(this, 'Rule', {
      eventBus: bus,
      eventPattern: { source: [props.source], detailType: [props.detailType] },
      targets: [new LambdaFunction(props.handler, { deadLetterQueue: this.deadLetters, retryAttempts: 185, maxEventAge: Duration.hours(24) })],
    });
  }
}
