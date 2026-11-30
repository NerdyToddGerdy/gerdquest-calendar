import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { campaign, defaultStartDate } from '@questender/engine/campaign'
import { initialState, reduce } from '@questender/engine/state'
import { NOTES_MAX } from '@questender/engine/types'
import { normalizeState } from '../src/save'
import { Notes } from '../src/ui/Notes'

// Player notes are the one unbounded part of a save (ADR 0004's save-size
// spike), so they are capped before saves go to the cloud (#2).
const today = '2026-11-23'
const start = () =>
  reduce(initialState(), { type: 'NEW_GAME', heroId: 'wren', seed: 3, campaignId: 'brightwatch', startDate: defaultStartDate(campaign('brightwatch'), today) })

describe('notes cap', () => {
  it('is about 64 KB of text', () => {
    expect(NOTES_MAX).toBe(65536)
  })

  it('keeps notes up to the cap and cuts anything longer', () => {
    const s = start()
    expect(reduce(s, { type: 'SET_NOTES', text: 'x'.repeat(NOTES_MAX) }).notes).toHaveLength(NOTES_MAX)
    expect(reduce(s, { type: 'SET_NOTES', text: 'x'.repeat(NOTES_MAX + 500) }).notes).toHaveLength(NOTES_MAX)
  })

  it('trims an older or imported save that is over the cap when it loads', () => {
    const s = { ...start(), notes: 'y'.repeat(NOTES_MAX * 2) }
    expect(normalizeState(s, today).notes).toHaveLength(NOTES_MAX)
    expect(normalizeState({ ...s, notes: 'short' }, today).notes).toBe('short')
  })

  it('warns near the cap, and never cuts text off while typing', () => {
    const near = renderToStaticMarkup(<Notes title="The Lamp" text={'z'.repeat(NOTES_MAX - 100)} onSave={() => {}} />)
    expect(near).not.toContain('maxLength')
    expect(near).toContain('100 characters left')
    expect(renderToStaticMarkup(<Notes title="The Lamp" text="A few words" onSave={() => {}} />)).not.toContain('characters left')
  })
})
