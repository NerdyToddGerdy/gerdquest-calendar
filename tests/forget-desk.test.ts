import { beforeEach, describe, expect, it } from 'vitest'
import { campaign, defaultStartDate } from '@questender/engine/campaign'
import { initialState, reduce } from '@questender/engine/state'
import { loadEntries, saveEntries } from '../src/calendarNotes'
import { finishForgetDesk, forgetDesk } from '../src/cloud/forgetDesk'
import { loadProgress, saveProgress } from '../src/progressStore'
import { listSlots, saveSlot } from '../src/save'
import { stubStorage } from './helpers/storage'

// Signing out takes the account's play off the device (campaigns, notes,
// progress) and leaves the player's preferences.

const today = '2026-11-23'
const start = (id: string) =>
  reduce(initialState(), { type: 'NEW_GAME', heroId: 'wren', seed: 3, campaignId: id, startDate: defaultStartDate(campaign(id), today) })

describe('forgetDesk (signing out)', () => {
  let store: Map<string, string>
  beforeEach(() => {
    store = stubStorage()
    saveSlot(start('brightwatch'))
    saveSlot(start('tutorial'))
    saveEntries([{ id: 'a', date: today, text: 'Dentist', time: '09:00' }] as never)
    saveProgress({ ...loadProgress(), daysPlayed: 4 } as never)
    store.set('questender.save.v1', '{}')
    store.set('gerdquest.theme', 'dark')
  })

  it('removes every campaign, the calendar notes and the progress record', () => {
    expect(listSlots()).toHaveLength(2)
    forgetDesk()
    expect(listSlots()).toEqual([])
    expect([...store.keys()].filter((k) => k.startsWith('questender.slot'))).toEqual([])
    expect(store.has('questender.save.v1')).toBe(false)
    expect(loadEntries()).toEqual([])
    expect(store.has('questender.progress')).toBe(false)
  })

  it('keeps preferences', () => {
    forgetDesk()
    expect(store.get('gerdquest.theme')).toBe('dark')
  })

  it('finishes on the next start, so a save that slipped in before the reload is removed too', () => {
    forgetDesk()
    saveSlot(start('brightwatch'))
    expect(finishForgetDesk()).toBe(true)
    expect(listSlots()).toEqual([])
    // Once finished, later starts leave the desk alone.
    saveSlot(start('brightwatch'))
    expect(finishForgetDesk()).toBe(false)
    expect(listSlots()).toHaveLength(1)
  })
})
