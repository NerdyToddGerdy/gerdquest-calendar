import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.css') ? [p] : []
  })

const files = [...walk('src'), 'public/landing.css']
const reduceBlocks = (css: string) => [...css.matchAll(/@media[^{]*prefers-reduced-motion:\s*reduce[^{]*\{/g)].length

describe('prefers-reduced-motion', () => {
  it('has a global backstop for the app and the landing page', () => {
    for (const f of ['src/index.css', 'public/landing.css']) {
      const css = readFileSync(f, 'utf8')
      const m = css.match(/@media[^{]*prefers-reduced-motion:\s*reduce[^{]*\{\s*\*,\s*\*::before,\s*\*::after\s*\{[^}]*\}/)
      expect(m, f).not.toBeNull()
      expect(m![0], f).toMatch(/animation-iteration-count:\s*1\s*!important/)
      expect(m![0], f).toMatch(/transition-duration:\s*0\.01ms\s*!important/)
    }
  })

  it('every stylesheet that animates is covered by a reduced-motion rule', () => {
    for (const f of files) {
      const css = readFileSync(f, 'utf8')
      if (!/@keyframes|animation\s*:|transition\s*:/.test(css)) continue
      // Either its own reduced-motion block, or the app-wide backstop in index.css.
      const covered = reduceBlocks(css) > 0 || (f.startsWith('src/') && reduceBlocks(readFileSync('src/index.css', 'utf8')) > 0)
      expect(covered, `${f} animates without a reduced-motion rule`).toBe(true)
    }
  })

  it('JS-driven animation checks the preference', () => {
    expect(readFileSync('src/ui/pageTurn.ts', 'utf8')).toMatch(/prefers-reduced-motion/)
  })
})
