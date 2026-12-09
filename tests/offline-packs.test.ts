import { describe, expect, it } from 'vitest'
import { packsFetched } from '../src/offline'

// On a first visit the game loads its campaign packs while the offline worker
// is still installing; once it takes over, those packs are fetched again
// through it so they are kept for offline play.

describe('packsFetched', () => {
  const base = 'https://example.test/gerdquest-calendar/'
  it('lists the pack files this page loaded, once each, and nothing else', () => {
    const entries = [
      { name: `${base}packs/emberroad/0f29c2e1892d.json` },
      { name: `${base}assets/play-abc.js` },
      { name: `${base}packs/emberroad/0f29c2e1892d.json` },
      { name: `${base}packs/santa/11aa.json#x` },
      { name: 'https://elsewhere.test/packs/emberroad/x.json' },
    ]
    expect(packsFetched(entries, base)).toEqual([`${base}packs/emberroad/0f29c2e1892d.json`, `${base}packs/santa/11aa.json`])
  })
  it('skips packs the worker already handled (and so already keeps)', () => {
    expect(packsFetched([{ name: `${base}packs/emberroad/a.json`, workerStart: 12.5 }, { name: `${base}packs/emberroad/b.json`, workerStart: 0 }], base)).toEqual([`${base}packs/emberroad/b.json`])
  })
  it('is empty when no pack was loaded', () => {
    expect(packsFetched([], base)).toEqual([])
  })
})
