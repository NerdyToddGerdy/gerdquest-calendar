// @vitest-environment node
// The localStorage wrapper every store goes through: reads fall back, writes never throw.
import { afterEach, describe, expect, it } from 'vitest'
import { hasUnsaved, readJSON, readString, removeKey, subscribeUnsaved, writeJSON, writeString } from '../src/storage'
import { clearEntries, loadEntries, saveEntries } from '../src/calendarNotes'
import { listSlots, readStoredSlot, saveSlot, writeStoredSlot } from '../src/save'
import { toStored } from '@questender/engine/saveFormat'
import { initialState, reduce } from '@questender/engine/state'
import { seenLatest } from '../src/appVersion'
import { formatSigned } from '../src/ui/format'
import { stubStorage } from './helpers/storage'

const g = globalThis as { localStorage?: unknown }
afterEach(() => {
  delete g.localStorage
})

describe('storage', () => {
  it('round-trips strings and JSON, and removes keys', () => {
    const m = stubStorage()
    writeString('a', 'x')
    writeJSON('b', { n: 1 })
    expect(readString('a')).toBe('x')
    expect(readJSON('b', null)).toEqual({ n: 1 })
    expect(m.get('b')).toBe('{"n":1}')
    removeKey('a')
    expect(readString('a')).toBeNull()
  })

  it('falls back on missing, empty or broken JSON', () => {
    const m = stubStorage()
    expect(readJSON('none', [])).toEqual([])
    m.set('empty', '')
    expect(readJSON('empty', 7)).toBe(7)
    m.set('bad', '{nope')
    expect(readJSON('bad', 'fb')).toBe('fb')
  })

  it('never throws when storage is blocked; reads give their error fallback', () => {
    const boom = () => {
      throw new Error('blocked')
    }
    g.localStorage = { getItem: boom, setItem: boom, removeItem: boom }
    expect(readString('k')).toBeNull()
    expect(readString('k', '')).toBe('')
    expect(readJSON('k', 3)).toBe(3)
    expect(() => {
      writeString('k', 'v')
      writeJSON('k', 1)
      removeKey('k')
    }).not.toThrow()
    expect(seenLatest()).toBe(true)
  })

  it('treats an absent version as unseen', () => {
    stubStorage()
    expect(seenLatest()).toBe(false)
  })
})

describe('when the player’s save can’t be stored', () => {
  const run = (seed: number) => reduce(initialState(), { type: 'NEW_GAME', campaignId: 'tutorial', startDate: '2026-12-14', seed })
  /** Storage that refuses writes while `full`. */
  function limited() {
    const m = stubStorage()
    const real = localStorage.setItem.bind(localStorage)
    const disk = { full: false, m }
    localStorage.setItem = (k, v) => {
      if (disk.full) throw new DOMException('full', 'QuotaExceededError')
      real(k, v)
    }
    return disk
  }

  it('says so for a campaign, keeps the last good save and its time together, and clears once it saves', () => {
    const disk = limited()
    const id = saveSlot(run(1))!
    const before = [listSlots()[0], readStoredSlot(id)]
    let told = 0
    const off = subscribeUnsaved(() => told++)
    disk.full = true
    expect(saveSlot(run(2))).toBeNull()
    expect(hasUnsaved()).toBe(true)
    // A new time beside an old save would sync the old one as the newest.
    expect([listSlots()[0], readStoredSlot(id)]).toEqual(before)
    expect(writeStoredSlot({ ...listSlots()[0], updated: 1 }, toStored(run(3)))).toBe(false)
    disk.full = false
    expect(saveSlot(run(2))).toBe(id)
    expect(hasUnsaved()).toBe(false)
    expect(told).toBe(2)
    off()
  })

  it('keeps calendar notes for the visit, and stores them when there is room', () => {
    const disk = limited()
    const notes = [{ id: 'a', date: '2026-12-22', text: 'Dentist' }]
    disk.full = true
    saveEntries(notes)
    expect(hasUnsaved()).toBe(true)
    expect(loadEntries()).toEqual(notes)
    disk.full = false
    saveEntries(loadEntries())
    expect(hasUnsaved()).toBe(false)
    expect(disk.m.get('questender.calendar')).toContain('Dentist')
    clearEntries()
    expect(loadEntries()).toEqual([])
  })

  it('says nothing about a preference that didn’t stick', () => {
    limited().full = true
    expect(writeString('questender.selectedTab', 'x')).toBe(false)
    expect(hasUnsaved()).toBe(false)
  })
})

describe('formatSigned', () => {
  it('uses a plus for zero and up and a true minus below', () => {
    expect(formatSigned(2)).toBe('+2')
    expect(formatSigned(0)).toBe('+0')
    expect(formatSigned(-1)).toBe('−1')
  })
})
