// The desk treats a weekend page as one stop: › goes Saturday → Monday.
import { describe, expect, it } from 'vitest'
import { deskSpanEnd, deskSpanStart, nextDeskDate, prevDeskDate, turnThrough } from '@questender/engine/desk'
import { canAdvance, initialState, reduce } from '@questender/engine/state'
import type { GameState } from '@questender/engine/types'

function finishPage(s: GameState): GameState {
  for (let guard = 0; guard < 50 && !canAdvance(s); guard++) {
    if (s.pending) {
      s = s.pending.type === 'pickpocket' ? reduce(s, { type: 'PICKPOCKET', take: false }) : reduce(s, { type: 'CONFIRM' })
      continue
    }
    const next = s.progress.steps.findIndex((x) => x === null)
    if (next >= 0) s = reduce(s, { type: 'CHOOSE', step: next, option: 0 })
    else s = reduce(s, { type: 'ROLL_ROUND' })
  }
  return s
}

// The Ember Road opens on a weekend page (Sat + Sun); start it on Sat Jan 3, 2026.
const game = (campaignId = 'emberroad', startDate = '2026-01-03') => reduce(initialState(), { type: 'NEW_GAME', seed: 1, campaignId, startDate })

describe('weekend pages on the desk', () => {
  const states = [game()]

  it('› skips the Sunday half of a weekend page', () => {
    expect(nextDeskDate(states, '2026-01-03', '2026-01-20')).toBe('2026-01-05')
    expect(nextDeskDate(states, '2026-01-05', '2026-01-20')).toBe('2026-01-06')
  })

  it('‹ lands on the Saturday, not the Sunday', () => {
    expect(prevDeskDate(states, '2026-01-05', '2026-01-03')).toBe('2026-01-03')
    expect(prevDeskDate(states, '2026-01-06', '2026-01-03')).toBe('2026-01-05')
  })

  it('the weekend reads as one range, and › never passes today', () => {
    expect(deskSpanEnd(states, '2026-01-03')).toBe('2026-01-04')
    expect(deskSpanEnd(states, '2026-01-05')).toBe('2026-01-05')
    expect(nextDeskDate(states, '2026-01-03', '2026-01-04')).toBe('2026-01-04')
  })

  it('opening on a Sunday shows the whole weekend from its Saturday', () => {
    expect(deskSpanStart(states, '2026-01-04', '2026-01-03')).toBe('2026-01-03')
    expect(deskSpanStart(states, '2026-01-03', '2026-01-03')).toBe('2026-01-03')
    expect(deskSpanStart(states, '2026-01-05', '2026-01-03')).toBe('2026-01-05')
    // The next weekend page (Sat Jan 10 + Sun Jan 11) too, and never before the earliest date.
    expect(deskSpanStart(states, '2026-01-11', '2026-01-03')).toBe('2026-01-10')
    expect(deskSpanStart(states, '2026-01-04', '2026-01-04')).toBe('2026-01-04')
  })

  it('keeps Sunday on its own when another campaign has a different page that day', () => {
    expect(deskSpanStart([...states, game('halcyon', '2026-01-04')], '2026-01-04', '2026-01-03')).toBe('2026-01-04')
  })

  it('stops at once long after every last page and before any first page', () => {
    expect(deskSpanStart(states, '2031-06-01', '2026-01-03')).toBe('2031-06-01')
    expect(deskSpanStart([game('emberroad', '2026-02-07')], '2026-01-20', '2026-01-01')).toBe('2026-01-01')
  })

  it('a date long after the campaign’s last page ends the range at once (it used to loop forever)', () => {
    expect(deskSpanEnd(states, '2031-06-01')).toBe('2031-06-01')
    expect(deskSpanEnd([game('verdant', '2026-01-03')], '2027-06-01')).toBe('2027-06-01')
  })

  it('a weekday campaign alongside keeps every date a stop', () => {
    // A campaign whose pages don't line up with Ember’s weekend keeps Sunday a stop.
    const mixed = [...states, game('halcyon', '2026-01-04')]
    expect(nextDeskDate(mixed, '2026-01-03', '2026-01-20')).toBe('2026-01-04')
  })

  it('jumping Saturday → Monday still turns the finished weekend page', () => {
    const done = finishPage(states[0])
    expect(canAdvance(done)).toBe(true)
    const next = nextDeskDate([done], '2026-01-03', '2026-01-20')
    expect(next).toBe('2026-01-05')
    expect(turnThrough(done, '2026-01-03', next).dayIndex).toBe(1)
    expect(turnThrough(states[0], '2026-01-03', next).dayIndex).toBe(0) // unfinished pages stay put
  })
})
