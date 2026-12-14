// Campaign rows for the owner's analytics report and the creator page's Admin
// tab (ADR 0012): how many runs of each campaign
// were started and finished, how many pages were played, and how players rated
// them, from the summed daily counters (`campaign_started#<id>`,
// `campaign_finished#<id>`, `page_completed#<id>#w<week>`,
// `campaign_rated#<id>#<stars>`). A run started before the counts began (or
// before the report's days) still shows, by its pages. Kept apart from the report so it can be
// tested without AWS.

export interface CampaignRow {
  campaign: string;
  started: number;
  finished: number;
  /** Pages played in the report's days, by any run of it, however old. */
  pages: number;
  /** How many runs were rated. */
  ratings: number;
  /** Mean stars (1–5) over those ratings, to one decimal; null when none. */
  stars: number | null;
}

export function campaignRows(totals: Map<string, number>): CampaignRow[] {
  const rows = new Map<string, CampaignRow & { starSum: number }>();
  const row = (campaign: string) => {
    let r = rows.get(campaign);
    if (!r) rows.set(campaign, (r = { campaign, started: 0, finished: 0, pages: 0, ratings: 0, stars: null, starSum: 0 }));
    return r;
  };
  for (const [key, n] of totals) {
    const [event, campaign, detail] = key.split('#');
    if (event === 'campaign_started') row(campaign).started += n;
    else if (event === 'campaign_finished') row(campaign).finished += n;
    else if (event === 'page_completed') row(campaign).pages += n;
    else if (event === 'campaign_rated') {
      const stars = Number(detail);
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) continue;
      const r = row(campaign);
      r.ratings += n;
      r.starSum += stars * n;
    }
  }
  return [...rows.values()]
    .map(({ starSum, ...r }) => ({ ...r, stars: r.ratings ? Math.round((starSum / r.ratings) * 10) / 10 : null }))
    .sort((a, b) => b.started - a.started || b.pages - a.pages || a.campaign.localeCompare(b.campaign));
}

export function formatCampaignRows(rows: CampaignRow[]): string[] {
  if (!rows.length) return ['  (no campaigns played yet)'];
  const width = Math.max(8, ...rows.map((r) => r.campaign.length));
  const lines = [`  ${'campaign'.padEnd(width)}  started  finished  pages  finish rate  rating`];
  for (const r of rows) {
    const rate = r.started ? `${Math.round((r.finished / r.started) * 100)}%` : '—';
    const rating = r.stars === null ? '—' : `${r.stars.toFixed(1)}★ (${r.ratings})`;
    lines.push(`  ${r.campaign.padEnd(width)}  ${String(r.started).padStart(7)}  ${String(r.finished).padStart(8)}  ${String(r.pages).padStart(5)}  ${rate.padStart(11)}  ${rating}`);
  }
  return lines;
}
