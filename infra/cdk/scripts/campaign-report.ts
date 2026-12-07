// Campaign rows for the owner's analytics report: how many runs of each campaign
// were started and finished, from the summed daily counters
// (`campaign_started#<id>`, `campaign_finished#<id>`). Kept apart from the
// report so it can be tested without AWS.

export interface CampaignRow {
  campaign: string;
  started: number;
  finished: number;
}

export function campaignRows(totals: Map<string, number>): CampaignRow[] {
  const rows = new Map<string, CampaignRow>();
  const row = (campaign: string) => {
    let r = rows.get(campaign);
    if (!r) rows.set(campaign, (r = { campaign, started: 0, finished: 0 }));
    return r;
  };
  for (const [key, n] of totals) {
    const [event, campaign] = key.split('#');
    if (event === 'campaign_started') row(campaign).started += n;
    else if (event === 'campaign_finished') row(campaign).finished += n;
  }
  return [...rows.values()].sort((a, b) => b.started - a.started || a.campaign.localeCompare(b.campaign));
}

export function formatCampaignRows(rows: CampaignRow[]): string[] {
  if (!rows.length) return ['  (no campaigns started or finished yet)'];
  const width = Math.max(8, ...rows.map((r) => r.campaign.length));
  const lines = [`  ${'campaign'.padEnd(width)}  started  finished  finish rate`];
  for (const r of rows) {
    const rate = r.started ? `${Math.round((r.finished / r.started) * 100)}%` : '—';
    lines.push(`  ${r.campaign.padEnd(width)}  ${String(r.started).padStart(7)}  ${String(r.finished).padStart(8)}  ${rate.padStart(11)}`);
  }
  return lines;
}
