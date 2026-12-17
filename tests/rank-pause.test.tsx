// Holiday pause controls: picker bounds, errors, ending, per-campaign calls, tab marker.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { emptyRank, pauseSlotUntil, pauseUntil, type RankRecord } from '@questender/engine/rank'
import { RankContext, type RankApi } from '../src/rank/RankContext'
import { PauseForm, PauseNote, PauseSection } from '../src/ui/rank/PauseControls'
import { PausedMark } from '../src/ui/rank/PausedMark'
import { pauseBounds, requestPause, slotPauseFor } from '../src/ui/rank/pauseRules'
import { Settings } from '../src/ui/Settings'

const today = '2027-01-05'

const api = (record: RankRecord = emptyRank()): RankApi =>
  ({ record, today, pauseUntil: vi.fn(() => null), endPause: vi.fn(), pauseSlot: vi.fn(() => null), endSlotPause: vi.fn() }) as unknown as RankApi

const withRank = (a: RankApi, node: React.ReactNode) => renderToStaticMarkup(<RankContext.Provider value={a}>{node}</RankContext.Provider>)

describe('holiday pause', () => {
  it('limits the picker to tomorrow through 14 days', () => {
    expect(pauseBounds(today)).toEqual({ min: '2027-01-06', max: '2027-01-19' })
    const out = withRank(api(), <PauseSection />)
    expect(out).toContain('min="2027-01-06"')
    expect(out).toContain('max="2027-01-19"')
    expect(out).toContain('Your seal run waits for you. Pages stay open; they’ll just show as behind.')
  })

  it('is part of Settings', () => {
    const out = withRank(api(), <Settings sound onToggleSound={() => {}} campaigns={1} onImport={() => {}} onExportAll={() => {}} onClose={() => {}} />)
    expect(out).toContain('Holiday pause')
  })

  it('shows an engine error inline', () => {
    const out = renderToStaticMarkup(<PauseForm today={today} current={null} scope="account" onPause={() => null} onEnd={() => {}} initialError="A pause lasts at most 14 days." />)
    expect(out).toContain('role="alert"')
    expect(out).toContain('A pause lasts at most 14 days.')
  })

  it('passes the engine error back, and asks for a date first', () => {
    const a = api()
    a.pauseUntil = () => 'Pick a day after today.'
    expect(requestPause(a, '2027-01-01')).toBe('Pick a day after today.')
    expect(requestPause(a, '')).toMatch(/Pick/)
  })

  it('shows the running pause with End pause, and a planned one', () => {
    const run = pauseUntil(emptyRank(), '2027-01-04', '2027-01-12')
    if (!run.ok) throw new Error('setup')
    const out = withRank(api(run.record), <PauseSection />)
    expect(out).toContain('Paused until Tue, Jan 12')
    expect(out).toContain('End pause')
    expect(out).not.toContain('type="date"')
    const planned = pauseUntil(emptyRank(), today, '2027-01-12')
    if (!planned.ok) throw new Error('setup')
    expect(withRank(api(planned.record), <PauseSection />)).toContain('Pause planned from')
    expect(withRank(api(run.record), <PauseNote />)).toContain('Paused until')
    expect(withRank(api(planned.record), <PauseNote />)).toBe('')
  })

  it('calls the per-campaign pause with the slot, and finds its pause for Resume', () => {
    const a = api()
    requestPause(a, '2027-01-10', 'slot-a')
    expect(a.pauseSlot).toHaveBeenCalledWith('slot-a', '2027-01-10')
    expect(a.pauseUntil).not.toHaveBeenCalled()
    const r = pauseSlotUntil(emptyRank(), 'slot-a', today, '2027-01-10')
    if (!r.ok) throw new Error('setup')
    expect(slotPauseFor(api(r.record), 'slot-a')).not.toBeNull()
    expect(slotPauseFor(api(r.record), 'slot-b')).toBeNull()
    const out = renderToStaticMarkup(<PauseForm today={today} current={{ from: '2027-01-06', until: '2027-01-10' }} scope="campaign" onPause={() => null} onEnd={() => {}} />)
    expect(out).toContain('Resume')
  })

  it('marks only a campaign paused today', () => {
    const r = pauseSlotUntil(emptyRank(), 'slot-a', '2027-01-04', '2027-01-10')
    if (!r.ok) throw new Error('setup')
    const out = withRank(api(r.record), <PausedMark slot="slot-a" />)
    expect(out).toContain('>Paused</span>')
    expect(withRank(api(r.record), <PausedMark slot="slot-b" />)).toBe('')
    expect(withRank(api(), <PausedMark slot="slot-a" />)).toBe('')
  })
})
