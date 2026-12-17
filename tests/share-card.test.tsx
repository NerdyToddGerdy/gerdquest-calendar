import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { emptyRank, type RankRecord } from '@questender/engine/rank'
import { RankContext, type RankApi } from '../src/rank/RankContext'
import { ShareCardHost } from '../src/ui/rank/share'
import { ShareEditor } from '../src/ui/rank/share/ShareEditor'
import { cardSvg, resolveVars, uniqueIds } from '../src/ui/rank/share/cardSvg'
import { monthGrid } from '../src/ui/rank/share/cardModel'

function api(record: RankRecord, over: Partial<RankApi> = {}): RankApi {
  return { record, status: { xp: 0, rank: 30, floor: 0, next: 1, progress: 0 }, today: '2026-12-17', events: [], dismiss() {}, setGoldSealDesign() {}, setFrame() {}, markWelcomed() {}, pauseUntil: () => null, endPause() {}, pauseSlot: () => null, endSlotPause() {}, saveCard: vi.fn(), shareOpen: true, openShare() {}, closeShare: vi.fn(), ...over }
}

describe('share card svg', () => {
  it('builds one svg with the footer facts and resolves theme variables', () => {
    const g = monthGrid('2026-12-17')
    const s = cardSvg({ rank: 5, rankTitle: 'Lamplighter', frame: 'frame-bronze', tokenSvg: '<svg viewBox="0 0 1 1"><circle id="a" fill="var(--accent)"/></svg>', monthLabel: g.label, weeks: g.weeks, sealFor: (d) => (d === '2026-12-01' ? '<svg viewBox="0 0 64 64"><circle/></svg>' : null), stats: { pages: 12, finished: 1, best: 4 }, tint: '#efe6cf', stickers: [], caption: 'Day 3 of A & B' })
    expect(s).toContain('Rank 5')
    expect(s).toContain('calendar.nerdygerdy.net')
    expect(s).toContain('Day 3 of A &amp; B')
    expect(s).not.toContain('var(--')
    expect(uniqueIds('<g id="x"/><use href="#x" clip-path="url(#x)"/>', 'p-')).toContain('url(#p-x)')
    expect(resolveVars('fill="var(--nope, red)"')).toContain('red')
  })
})

describe('share card editor', () => {
  // No DOM environment or testing library in this repo: render to markup. Clicks and the cap itself are covered in share-card-model.test.ts.
  it('renders the editor with an add button per earned sticker and the card preview', () => {
    const record = emptyRank()
    record.high = { rank: 30, unlocks: ['sticker-wax-drip', 'sticker-inkpot', 'sticker-quill'] }
    record.card = { background: null, caption: 'Hello', stickers: [{ id: 'sticker-quill', x: 0.5, y: 0.5, rotation: 6, scale: 1 }] }
    const html = renderToStaticMarkup(
      <RankContext.Provider value={api(record)}>
        <ShareEditor />
      </RankContext.Provider>,
    )
    expect(html).toContain('aria-label="Share card"')
    expect(html).toContain('Add Wax drip sticker')
    expect(html).toContain('1 of 8')
    expect(html).toContain('Quill sticker')
    expect(html).toContain('Share card</button>')
  })

  it('host renders nothing when closed', () => {
    const html = renderToStaticMarkup(
      <RankContext.Provider value={api(emptyRank(), { shareOpen: false })}>
        <ShareCardHost />
      </RankContext.Provider>,
    )
    expect(html).toBe('')
  })
})
