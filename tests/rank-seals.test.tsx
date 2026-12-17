import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { sealDesigns, emptyRank, type Completion, type RankRecord } from '@questender/engine/rank'
import { currentDay, initialState, reduce } from '@questender/engine/state'
import { DayView } from '../src/ui/DayView'
import { sealSvg } from '../src/ui/rank/sealArt'
import { Seal } from '../src/ui/rank/Seal'
import { xpText } from '../src/ui/rank/xpText'
import { CalendarView } from '../src/ui/CalendarView'
import { RankContext, type RankApi, type RankEvent } from '../src/rank/RankContext'
import { finishPage } from './helpers/play'

/** Cheap well-formedness check (no DOM here): tags balance and attribute quotes pair up. */
function wellFormed(svg: string): boolean {
  const stack: string[] = []
  for (const m of svg.matchAll(/<(\/?)([a-z]+)((?:\s+[\w:-]+="[^"]*"|\s+[\w:-]+)*)\s*(\/?)>/g)) {
    if (m[4]) continue
    if (m[1]) {
      if (stack.pop() !== m[2]) return false
    } else stack.push(m[2])
  }
  return stack.length === 0 && svg.replace(/<[^>]*>/g, '') === '' && svg.startsWith('<svg')
}

const designs = sealDesigns().map((d) => d.id)

describe('seal art', () => {
  it('every design and kind is valid svg, and simple differs from full', () => {
    for (const design of designs) {
      const full = sealSvg({ kind: 'gold', design, size: 64 })
      const simple = sealSvg({ kind: 'gold', design, size: 64, simple: true })
      for (const s of [full, simple]) {
        expect(wellFormed(s)).toBe(true)
        expect(s).toContain('data-layer="base"')
        expect(s).toContain('data-layer="emblem"')
      }
      expect(simple).not.toBe(full)
    }
    for (const kind of ['sealed', 'late'] as const) {
      const full = sealSvg({ kind, color: '#336699', size: 40 })
      expect(wellFormed(full)).toBe(true)
      expect(sealSvg({ kind, color: '#336699', size: 40, simple: true })).not.toBe(full)
    }
  })
  it('designs differ from each other; late is grey and campaign seals take the colour', () => {
    expect(new Set(designs.map((design) => sealSvg({ kind: 'gold', design, size: 64 }))).size).toBe(designs.length)
    expect(sealSvg({ kind: 'sealed', color: '#336699', size: 40 })).toContain('#336699')
    expect(sealSvg({ kind: 'late', color: '#336699', size: 40 })).not.toContain('#336699')
    expect(sealSvg({ kind: 'sealed', color: '#336699', size: 40 })).not.toBe(sealSvg({ kind: 'late', size: 40 }))
  })
})

describe('Seal component', () => {
  it('presses with animation for campaign and gold seals, never for the bland seal', () => {
    expect(renderToStaticMarkup(<Seal kind="sealed" color="#a33" press />)).toContain('seal-press')
    expect(renderToStaticMarkup(<Seal kind="gold" design="seal-crown" press />)).toContain('seal-press')
    const late = renderToStaticMarkup(<Seal kind="late" press />)
    expect(late).not.toContain('seal-press')
    expect(late).toContain('seal-late')
    expect(renderToStaticMarkup(<Seal kind="sealed" color="#a33" />)).not.toContain('seal-press')
  })
})

describe('xp text', () => {
  const page: RankEvent = { id: '1', kind: 'page', slot: 'a', campaignId: 'brightwatch', page: 0, xp: 12, multiplier: 1.2, sealed: true }
  it('formats pages and gold days', () => {
    expect(xpText(page)).toBe('+12 XP (1.2x)')
    expect(xpText({ ...page, multiplier: 1 })).toBe('+12 XP')
    expect(xpText({ id: '2', kind: 'gold', day: '2026-01-05', xp: 25, campaigns: 5 })).toBe('Gold seal: +25 XP (5 campaigns)')
    expect(xpText({ id: '3', kind: 'rankUp', ranks: [2] })).toBeNull()
  })
})

describe('calendar seals', () => {
  const comp = (page: number, date: string, day: string | null): Completion => ({ slot: 'a', campaignId: 'brightwatch', page, date, end: date, at: day ? 1 : null, day: day as never })
  const game = () => finishPage(reduce(initialState(), { type: 'NEW_GAME', heroId: 'wren', seed: 3, campaignId: 'brightwatch', startDate: '2026-01-05' }))
  const html = (r: RankRecord | null) => {
    const view = <CalendarView slots={[{ id: 'a', state: game() }]} viewDate="2026-01-05" today="2026-01-12" onPick={() => {}} initialEntries={[]} />
    return renderToStaticMarkup(r ? <RankContext.Provider value={{ record: r, events: [], dismiss() {} } as unknown as RankApi}>{view}</RankContext.Provider> : view)
  }
  it('shows gold, sealed and late days, with none animated', () => {
    const r = emptyRank()
    r.goldSealDesign = 'seal-crown'
    r.golds = [{ day: '2026-01-05', campaigns: 3, at: 1 }]
    r.completions = [comp(0, '2026-01-05', '2026-01-05'), comp(1, '2026-01-06', '2026-01-06'), comp(2, '2026-01-07', '2026-01-09')]
    const out = html(r)
    expect(out).toContain('data-seal="gold"')
    expect(out).toContain('data-design="seal-crown"')
    expect(out).toContain('data-seal="sealed"')
    expect(out).toContain('data-seal="late"')
    expect(out).not.toContain('seal-press')
  })
  it('paused days get a quiet marker', () => {
    const r = emptyRank()
    r.pauses = [{ from: '2026-01-08', until: '2026-01-09' }]
    expect(html(r)).toContain('cal-pause')
  })
  it('without a Rank record, finished pages still show (as grey seals, never as sealed)', () => {
    const out = html(null)
    expect(out).toContain('data-seal="late"')
    expect(out).not.toMatch(/<span class="seal seal-sealed[^"]*cal-seal/)
  })
  it('seals replace checkmarks: one seal per campaign, labelled per campaign', () => {
    const r = emptyRank()
    r.completions = [comp(0, '2026-01-05', '2026-01-05')]
    const out = html(r)
    expect(out).not.toContain('✓')
    expect(out).toMatch(/aria-label="Monday, Jan 5, 2026\. The Lamp at Brightwatch \(Wren\): Completed on its day"/)
    expect(out).toContain('Completed on its day (1)')
  })
})

describe('day page seal row', () => {
  const game = () => finishPage(reduce(initialState(), { type: 'NEW_GAME', heroId: 'wren', seed: 3, campaignId: 'brightwatch', startDate: '2026-01-05' }))
  const html = (r: RankRecord, today = '2026-01-05') => {
    const s = game()
    const day = currentDay(s)!
    return renderToStaticMarkup(
      <RankContext.Provider value={{ record: r, events: [], dismiss() {} } as unknown as RankApi}>
        <DayView slotId="a" state={s} day={day} dispatch={() => {}} today={today} />
      </RankContext.Provider>,
    )
  }
  const c = (day: string | null): Completion => ({ slot: 'a', campaignId: 'brightwatch', page: 0, date: '2026-01-05', end: '2026-01-05', at: 1, day: day as never })
  it('shows a sealed page quietly, no press without a fresh event', () => {
    const r = emptyRank()
    r.completions = [c('2026-01-05')]
    const out = html(r)
    expect(out).toContain('data-seal="sealed"')
    expect(out).not.toContain('seal-press')
    expect(out).toContain('The next page')
    expect(out).toContain('Unlocks at midnight')
  })
  it('shows the bland seal for a late page', () => {
    const r = emptyRank()
    r.completions = [c('2026-01-09')]
    expect(html(r, '2026-01-09')).toContain('data-seal="late"')
  })
  it('nudges only when today is unsealed and the window has seals', () => {
    const r = emptyRank()
    r.completions = [{ ...c('2026-01-04'), page: 9, date: '2026-01-04', end: '2026-01-04' }, c('2026-01-09')]
    expect(html(r, '2026-01-09')).toContain('Seal today to keep your 1/')
    const sealedToday = emptyRank()
    sealedToday.completions = [c('2026-01-05')]
    expect(html(sealedToday)).not.toContain('Seal today')
    expect(html(emptyRank(), '2026-01-09')).not.toContain('Seal today')
  })
})

describe('the stamp press', () => {
  it('a fresh seal is pressed by a stamp; a settled or late one is not', () => {
    const fresh = renderToStaticMarkup(<Seal kind="sealed" color="#336699" mark="L" size={120} press label="Sealed on its day" />)
    expect(fresh).toContain('seal-stamp')
    expect(fresh).toContain('seal-press')
    expect(renderToStaticMarkup(<Seal kind="sealed" color="#336699" size={120} />)).not.toContain('seal-stamp')
    expect(renderToStaticMarkup(<Seal kind="late" size={80} press />)).not.toContain('seal-stamp')
  })
  it('a full-size campaign seal carries its initial; the calendar’s small one does not', () => {
    expect(sealSvg({ kind: 'sealed', color: '#336699', size: 120, mark: 'lamp' })).toMatch(/<text[^>]*>L<\/text>/)
    expect(sealSvg({ kind: 'sealed', color: '#336699', size: 24, simple: true, mark: 'L' })).not.toContain('<text')
  })
})
