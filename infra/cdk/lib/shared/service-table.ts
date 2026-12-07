import { AttributeType, Billing, TableV2 } from 'aws-cdk-lib/aws-dynamodb';
import type { Construct } from 'constructs';
import type { Config } from './config.js';
import { dataRemovalPolicy } from './naming.js';

export interface ServiceTableProps {
  config: Config;
  /** The service that owns the table; names it `<prefix>-<service>`. */
  service: string;
  /** Name of a TTL attribute, if items expire. */
  timeToLiveAttribute?: string;
  /** Point-in-time recovery. Default: prod only (a few cents a month; dev stays at $0). */
  pointInTimeRecovery?: boolean;
}

/**
 * A service's own single-table DynamoDB table (ADR 0004/0005): `pk`/`sk`
 * strings, on-demand billing, deletion protection in prod, and data kept when
 * a prod stack is deleted.
 */
export class ServiceTable extends TableV2 {
  constructor(scope: Construct, id: string, props: ServiceTableProps) {
    const { config } = props;
    const prod = config.stage === 'prod';
    super(scope, id, {
      tableName: `${config.prefix}-${props.service}`,
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      sortKey: { name: 'sk', type: AttributeType.STRING },
      billing: Billing.onDemand(),
      ...(props.timeToLiveAttribute ? { timeToLiveAttribute: props.timeToLiveAttribute } : {}),
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: props.pointInTimeRecovery ?? prod },
      deletionProtection: prod,
      removalPolicy: dataRemovalPolicy(config),
    });
  }
}
