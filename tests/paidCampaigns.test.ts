// @vitest-environment node
// Paid campaigns on the device (#3, step 2): the server first, the device's
// copy only when offline, and never a smaller copy over a bigger one.
import { describe, expect, it } from 'vitest'
import { availableCatalog, campaignEntry, isServerReleased } from '@questender/engine/campaign'
import type { LibraryEntry } from '@gerdquest/api-types/commerce'
import type { CommerceApi } from '../src/cloud/commerceClient'
import { Offline } from '../src/cloud/net'
import { SignedOut } from '../src/cloud/savesClient'
import { betterRelease, registerLibrary, releaseFetcher, type ReleaseCache } from '../src/paidCampaigns'

function memoryCache(): ReleaseCache & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>()
  return { data, get: async (id) => data.get(id), put: async (id, p) => void data.set(id, p), clear: async () => data.clear() }
}

function fakeApi(answer: (start?: string) => unknown): CommerceApi & { asked: unknown[][] } {
  const asked: unknown[][] = []
  return {
    asked,
    library: async () => ({ campaigns: [] }),
    registerRun: async (campaignId, startDate) => ({ campaignId, startDate, created: true }),
    async pages(id, start, tz) {
      asked.push([id, start, tz])
      const a = answer(start)
      if (a instanceof Error) throw a
      return a
    },
    deleteMe: async () => {},
  }
}

describe('betterRelease', () => {
  it('replaces with a new version, or the same version with as many pages or more', () => {
    expect(betterRelease(undefined, { stamp: 'a', released: 0 })).toBe(true)
    expect(betterRelease({ stamp: 'a', released: 5 }, { stamp: 'a', released: 4 })).toBe(false)
    expect(betterRelease({ stamp: 'a', released: 5 }, { stamp: 'a', released: 6 })).toBe(true)
    expect(betterRelease({ stamp: 'a', released: 5 }, { stamp: 'b', released: 1 })).toBe(true)
  })
})

describe('releaseFetcher', () => {
  it('asks the server with the time zone, and keeps the answer for offline', async () => {
    const cache = memoryCache()
    const fetch = releaseFetcher(fakeApi(() => ({ stamp: 's', released: 3 })), cache, 'paid', () => 'Europe/Oslo')
    expect(await fetch('2027-03-01')).toEqual({ stamp: 's', released: 3 })
    expect(cache.data.get('paid')).toEqual({ stamp: 's', released: 3 })
  })

  it('never lets a no-run answer or a smaller one replace what is kept', async () => {
    const cache = memoryCache()
    cache.data.set('paid', { stamp: 's', released: 9 })
    await releaseFetcher(fakeApi(() => ({ stamp: 's', released: 0 })), cache, 'paid')()
    await releaseFetcher(fakeApi(() => ({ stamp: 's', released: 4 })), cache, 'paid')('2027-03-08')
    expect(cache.data.get('paid')).toEqual({ stamp: 's', released: 9 })
  })

  it('falls back to the kept copy offline or signed out, and passes other errors on', async () => {
    const cache = memoryCache()
    await expect(releaseFetcher(fakeApi(() => new Offline()), cache, 'paid')('2027-03-01')).rejects.toBeInstanceOf(Offline)
    cache.data.set('paid', { stamp: 's', released: 2 })
    expect(await releaseFetcher(fakeApi(() => new Offline()), cache, 'paid')('2027-03-01')).toEqual({ stamp: 's', released: 2 })
    expect(await releaseFetcher(fakeApi(() => new SignedOut()), cache, 'paid')()).toEqual({ stamp: 's', released: 2 })
    await expect(releaseFetcher(fakeApi(() => new Error('not_owned')), cache, 'paid')('2027-03-01')).rejects.toThrow('not_owned')
  })
})

describe('registerLibrary', () => {
  it('registers new server campaigns, and leaves bundled ones and repeats alone', () => {
    const entry = { ...campaignEntry('thaw'), id: 'lib-paid', title: 'A paid one' }
    const lib: LibraryEntry[] = [
      { entry, version: 'v', access: 'owned' },
      { entry: campaignEntry('brightwatch'), version: 'v', access: 'free' },
    ]
    const api = fakeApi(() => null)
    expect(registerLibrary(lib, api, memoryCache())).toEqual(['lib-paid'])
    expect(isServerReleased('lib-paid')).toBe(true)
    expect(isServerReleased('brightwatch')).toBe(false)
    expect(campaignEntry('lib-paid').title).toBe('A paid one')
    expect(registerLibrary(lib, api, memoryCache())).toEqual([])
  })

  it('an archived free campaign stays playable but is never offered for a new start; an owned one still is', () => {
    const gone = { ...campaignEntry('brightwatch'), id: 'lib-archived', title: 'Archived and free' }
    const bought = { ...campaignEntry('brightwatch'), id: 'lib-bought', title: 'Archived but bought' }
    registerLibrary([{ entry: gone, version: 'v', access: 'free', archived: true }, { entry: bought, version: 'v', access: 'owned', archived: true }], fakeApi(() => null), memoryCache())
    expect(campaignEntry('lib-archived').title).toBe('Archived and free')
    const offered = availableCatalog('2027-03-10').map((c) => c.id)
    expect(offered).not.toContain('lib-archived')
    expect(offered).toContain('lib-bought')
  })
})
