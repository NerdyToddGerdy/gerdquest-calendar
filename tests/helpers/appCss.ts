import { readdirSync, readFileSync } from 'node:fs'

/** The game's styles as the build joins them (src/App.css imports src/styles/ in order). */
export function appCss(): string {
  const dir = new URL('../../src/styles/', import.meta.url)
  return readdirSync(dir).sort().map((n) => readFileSync(new URL(n, dir), 'utf8')).join('\n')
}
