// @vitest-environment node
// The card a shared link shows (Discord, Slack, iMessage…): every page people
// share says what the game is, with the preview image, and never a campaign
// count that goes stale as campaigns are added.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const meta = (html: string, key: string) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]+)"`).exec(html)?.[1]

describe.each(['index.html', 'play/index.html'])('%s share card', (file) => {
  const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')

  it('has a title, a description that says what the game is, and the preview image', () => {
    expect(meta(html, 'og:title')).toMatch(/GerdQuest Calendar/)
    expect(meta(html, 'og:description')).toMatch(/role-playing game/)
    expect(meta(html, 'og:image')).toBe('__SITE_URL__og.png')
    expect(meta(html, 'twitter:card')).toBe('summary_large_image')
  })

  it('names no campaign count', () => {
    for (const key of ['description', 'og:description', 'twitter:description']) {
      expect(meta(html, key) ?? '', key).not.toMatch(/\b(\d+|two|three|four|five|six|seven|eight|nine|ten)\s+campaigns\b/i)
    }
  })
})
