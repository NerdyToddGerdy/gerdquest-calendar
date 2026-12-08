// @vitest-environment node
// The localStorage wrapper every store goes through: reads fall back, writes never throw.
import { afterEach, describe, expect, it } from 'vitest'
import { readJSON, readString, removeKey, writeJSON, writeString } from '../src/storage'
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

describe('formatSigned', () => {
  it('uses a plus for zero and up and a true minus below', () => {
    expect(formatSigned(2)).toBe('+2')
    expect(formatSigned(0)).toBe('+0')
    expect(formatSigned(-1)).toBe('−1')
  })
})
