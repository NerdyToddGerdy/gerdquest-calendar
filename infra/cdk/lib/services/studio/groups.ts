import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';

/**
 * The caller's Cognito groups, from the verified access token. API Gateway's
 * JWT authorizer passes an array claim as a string like "[creators owners]";
 * a real array is accepted too.
 */
export function groupsOf(event: APIGatewayProxyEventV2WithJWTAuthorizer): string[] {
  const raw: unknown = event.requestContext.authorizer?.jwt?.claims?.['cognito:groups'];
  if (Array.isArray(raw)) return raw.filter((g): g is string => typeof g === 'string');
  if (typeof raw !== 'string') return [];
  return raw.replace(/^\[|\]$/g, '').split(/[\s,]+/).filter(Boolean);
}
