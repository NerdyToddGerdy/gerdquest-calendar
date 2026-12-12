// Formats feedback messages for the owner's `npm run feedback`. Kept apart from
// the script so it can be tested without AWS.

export interface FeedbackRow {
  at: string;
  kind: string;
  message: string;
  email?: string;
  contactOk?: boolean;
  version: string;
}

const LABEL: Record<string, string> = { idea: 'Idea', problem: 'Problem', other: 'Other' };

/** Newest first; one block per message, with how (and whether) to reply. */
export function formatFeedback(rows: FeedbackRow[], kind?: string): string[] {
  const shown = rows.filter((r) => !kind || r.kind === kind).sort((a, b) => b.at.localeCompare(a.at));
  if (!shown.length) return ['(no feedback in this window)'];
  const out: string[] = [];
  for (const r of shown) {
    const reply = !r.email ? 'anonymous' : r.contactOk ? `${r.email} — OK to reach out` : `${r.email} — please don't reach out`;
    out.push(`${r.at.slice(0, 16).replace('T', ' ')} UTC  ${LABEL[r.kind] ?? r.kind}  v${r.version}  (${reply})`);
    for (const line of r.message.split('\n')) out.push(`  ${line}`);
    out.push('');
  }
  return out;
}
