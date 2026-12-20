// Two different copies of one campaign (#2): the player is asked which to keep,
// with each copy's page and save time, and a hint at which is further along.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { SlotConflict } from '../src/cloud/sync'
import { TwoCopies } from '../src/ui/TwoCopies'

const conflict = (over: Partial<SlotConflict> = {}): SlotConflict => ({
  slotId: 'emberroad-2026-11-14',
  campaignId: 'emberroad',
  startDate: '2026-11-14',
  mine: { dayIndex: 17, finished: false, updated: Date.UTC(2026, 11, 19, 12), heroName: 'Wren' },
  theirs: { dayIndex: 14, finished: false, updated: Date.UTC(2026, 11, 19, 16, 23), heroName: 'Wren' },
  further: 'mine',
  ...over,
})
const html = (c: SlotConflict) => renderToStaticMarkup(<TwoCopies conflict={c} title="The Ember Road" onChoose={async () => {}} onLater={() => {}} />)

describe('which copy to keep', () => {
  it('shows both copies, page by page, and both choices, plus deciding later', () => {
    const out = html(conflict())
    expect(out).toContain('Two versions of The Ember Road')
    expect(out).toContain('<h3>This device</h3>')
    expect(out).toContain('<h3>Your account</h3>')
    expect(out).toMatch(/Page 18<span class="two-copies-badge">Further along<\/span>/)
    expect(out).toContain('Page 15')
    expect(out).toContain('Keep this device’s')
    expect(out).toContain('Keep your account’s')
    expect(out).toContain('Decide later')
  })

  it('points to the copy played further, and marks none when they’re level', () => {
    expect(html(conflict({ further: 'theirs' }))).toMatch(/<button class="primary"[^>]*>Keep your account’s/)
    expect(html(conflict({ further: 'mine' }))).toMatch(/<button class="primary"[^>]*>Keep this device’s/)
    expect(html(conflict({ further: null }))).not.toContain('Further along')
  })

  it('says Finished for a finished campaign', () => {
    expect(html(conflict({ theirs: { dayIndex: 40, finished: true, updated: 0, heroName: 'Wren' }, further: 'theirs' }))).toContain('Finished<span class="two-copies-badge">')
  })
})
