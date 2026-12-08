import { QueryCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export type Item = Record<string, unknown>;

export interface QueryAllOptions {
  /** Only items whose sort key starts with this (every item under `pk` when empty or absent). */
  prefix?: string;
  /** A ProjectionExpression, e.g. 'pk, sk'. */
  projection?: string;
  /** 'COUNT' returns no items, only the count. */
  select?: 'COUNT';
}

/** Every item under one partition key, following DynamoDB's pages to the end. */
export async function queryAll(db: DynamoDBDocumentClient, table: string, pk: string, o: QueryAllOptions = {}): Promise<{ items: Item[]; count: number }> {
  let items: Item[] = [];
  let count = 0;
  let start: Item | undefined;
  do {
    const out = await db.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: o.prefix ? 'pk = :pk AND begins_with(sk, :p)' : 'pk = :pk',
        ExpressionAttributeValues: o.prefix ? { ':pk': pk, ':p': o.prefix } : { ':pk': pk },
        ExclusiveStartKey: start,
        ...(o.projection ? { ProjectionExpression: o.projection } : {}),
        ...(o.select ? { Select: o.select } : {}),
      }),
    );
    items = items.concat((out.Items ?? []) as Item[]);
    count += out.Count ?? 0;
    start = out.LastEvaluatedKey;
  } while (start);
  return { items, count };
}
