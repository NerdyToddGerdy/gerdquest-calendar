// Pack problems in words a creator can follow.

/** A schema path like "pages.3.combat.enemies" in words a creator can follow. */
export function friendly(problem: string): string {
  return problem
    .replace(/^page (\d+) \(([^)]+)\)/, 'Day $1')
    .replace(/^pages\.(\d+)\./, (_, n: string) => `Day ${Number(n) + 1}, `)
    .replace(/^content\.(\w+)\.(\d+)\./, (_, k: string, n: string) => `${k} ${Number(n) + 1}, `)
    .replace(/steps\.(\d+)\.options\.(\d+)/g, (_, a: string, b: string) => `step ${Number(a) + 1} option ${Number(b) + 1}`)
}
