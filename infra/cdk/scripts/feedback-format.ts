// Formats feedback messages for the owner's `npm run feedback`. Kept apart from
// the script so it can be tested without AWS.

/** Where the owner is with a message: new (no status yet), viewed, then completed. */
export const FEEDBACK_STATUSES = ['new', 'viewed', 'completed'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export interface FeedbackRow {
  pk?: string;
  sk?: string;
  /** Set by the owner (`npm run feedback:mark`); absent means new. */
  status?: 'viewed' | 'completed';
  statusAt?: string;
  at: string;
  kind: string;
  message: string;
  email?: string;
  contactOk?: boolean;
  version: string;
}

const LABEL: Record<string, string> = { idea: 'Idea', problem: 'Problem', other: 'Other' };
const STATUS_LABEL: Record<FeedbackStatus, string> = { new: 'New', viewed: 'Viewed', completed: 'Completed' };

export const isFeedbackStatus = (s: string | undefined): s is FeedbackStatus => (FEEDBACK_STATUSES as readonly string[]).includes(s ?? '');

/** "New", "Viewed" or "Completed", as the owner left it. */
export const statusLabel = (r: Pick<FeedbackRow, 'status'>) => STATUS_LABEL[r.status ?? 'new'];

/**
 * The DynamoDB update that sets a message's status (or clears it, for new).
 * Only on a message that exists, so a mistyped key never creates a row; the
 * message's own fields and its expiry (ttl) are left alone.
 */
export interface StatusUpdate {
  ConditionExpression: string;
  UpdateExpression: string;
  ExpressionAttributeNames: Record<string, string>;
  ExpressionAttributeValues?: Record<string, string>;
}

export function statusUpdate(status: FeedbackStatus, at: string): StatusUpdate {
  const common = { ConditionExpression: 'attribute_exists(pk)' };
  if (status === 'new')
    return { ...common, UpdateExpression: 'REMOVE #status, #statusAt', ExpressionAttributeNames: { '#status': 'status', '#statusAt': 'statusAt' } };
  return {
    ...common,
    UpdateExpression: 'SET #status = :status, #statusAt = :at',
    ExpressionAttributeNames: { '#status': 'status', '#statusAt': 'statusAt' },
    ExpressionAttributeValues: { ':status': status, ':at': at },
  };
}

/** Newest first; one block per message, with how (and whether) to reply. */
export function formatFeedback(rows: FeedbackRow[], kind?: string, hideCompleted = false): string[] {
  const shown = rows.filter((r) => (!kind || r.kind === kind) && !(hideCompleted && r.status === 'completed')).sort((a, b) => b.at.localeCompare(a.at));
  if (!shown.length) return ['(no feedback in this window)'];
  const out: string[] = [];
  for (const r of shown) {
    const reply = !r.email ? 'anonymous' : r.contactOk ? `${r.email} — OK to reach out` : `${r.email} — please don't reach out`;
    out.push(`${r.at.slice(0, 16).replace('T', ' ')} UTC  ${LABEL[r.kind] ?? r.kind}  v${r.version}  [${statusLabel(r)}]  (${reply})`);
    for (const line of r.message.split('\n')) out.push(`  ${line}`);
    out.push('');
  }
  return out;
}
