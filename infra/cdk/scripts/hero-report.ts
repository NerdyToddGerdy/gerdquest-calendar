// Pure pieces of the hero section of the analytics report (#123), kept apart
// from the AWS calls so they can be tested.

/** One campaign's roster: the hero content ids a player can pick from. */
export interface Roster {
  campaign: string;
  heroes: string[];
}

export interface HeroRow {
  campaign: string;
  hero: string;
  start: number;
  carryOn: number;
  /** Share of this campaign's picks (start + carry on), 0 to 1; 0 when nothing was picked. */
  share: number;
}

type Picks = { start: number; carryOn: number };

/** Totals over the chosen days are keyed `hero_chosen#<campaign>#<how>#<hero>`. */
export function heroRows(total: Map<string, number>, roster: Roster[]): HeroRow[] {
  const seen = new Map<string, Map<string, Picks>>();
  for (const [k, n] of total) {
    const [event, campaign, how, hero] = k.split('#');
    if (event !== 'hero_chosen' || !campaign || !hero) continue;
    const byHero = seen.get(campaign) ?? new Map<string, Picks>();
    const row = byHero.get(hero) ?? { start: 0, carryOn: 0 };
    if (how === 'start') row.start += n;
    else row.carryOn += n;
    byHero.set(hero, row);
    seen.set(campaign, byHero);
  }
  const rows: HeroRow[] = [];
  const campaigns = [...new Set([...roster.map((r) => r.campaign), ...seen.keys()])];
  for (const campaign of campaigns) {
    // Heroes counted but missing from the roster (retired or renamed content) still show.
    const heroes = [...new Set([...(roster.find((r) => r.campaign === campaign)?.heroes ?? []), ...(seen.get(campaign)?.keys() ?? [])])];
    const picks = (h: string): Picks => seen.get(campaign)?.get(h) ?? { start: 0, carryOn: 0 };
    const all = heroes.reduce((a, h) => a + picks(h).start + picks(h).carryOn, 0);
    for (const hero of heroes) {
      const p = picks(hero);
      rows.push({ campaign, hero, start: p.start, carryOn: p.carryOn, share: all ? (p.start + p.carryOn) / all : 0 });
    }
  }
  return rows;
}

export function formatHeroRows(rows: HeroRow[]): string[] {
  const lines: string[] = [];
  let current = '';
  for (const r of rows) {
    if (r.campaign !== current) {
      current = r.campaign;
      lines.push(`  ${current}`);
    }
    lines.push(`    ${r.hero.padEnd(16)} start ${String(r.start).padStart(4)}  carry on ${String(r.carryOn).padStart(4)}  ${`${Math.round(r.share * 100)}%`.padStart(4)}`);
  }
  return lines;
}
