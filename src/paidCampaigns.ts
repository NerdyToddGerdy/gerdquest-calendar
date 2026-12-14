// Paid campaigns in the app (#3, step 2). Rule: the device never holds more
// of a paid campaign than the server has released to this player.
//
// - The player's library (which server campaigns they may play) comes from the
//   commerce API after sign-in, and is remembered on this device so their runs
//   still open offline. Its catalog entries register with the engine before
//   the desk loads (see main.tsx).
// - Pages come from the server, by run and by date (engine registerReleaseLoader).
//   The latest answer per campaign is kept in IndexedDB, so pages already
//   released can be re-read offline. Nothing is fetched ahead of its day.
// - Signing out or deleting the account clears both from this device.
import { isServerReleased, listCatalog, registerCatalog, markArchived, registerReleaseLoader } from '@questender/engine/campaign'
import type { CampaignEntry } from '@questender/engine/types'
import type { LibraryEntry } from '@gerdquest/api-types/commerce'
import { isSignedIn } from './cloud/auth'
import { commerceApi, type CommerceApi } from './cloud/commerceClient'
import { cloudConfig, commerceApiUrl } from './cloud/config'
import { Offline } from './cloud/net'
import { SignedOut } from './cloud/request'
import { readJSON, removeKey, writeJSON } from './storage'

const LIBRARY_KEY = 'gerdquest.library'

/** Where released packs are kept on this device. Tests pass a memory one. */
export interface ReleaseCache {
  get(campaignId: string): Promise<unknown>
  put(campaignId: string, pack: unknown): Promise<void>
  clear(): Promise<void>
}

/** IndexedDB, one record per campaign. Any failure just means no offline copy. */
export function idbReleaseCache(name = 'gerdquest-paid'): ReleaseCache {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(name, 1)
      req.onupgradeneeded = () => req.result.createObjectStore('released')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  const run = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> => {
    try {
      const db = await open()
      return await new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction('released', mode).objectStore('released'))
        req.onsuccess = () => resolve(req.result as T)
        req.onerror = () => reject(req.error)
      }).finally(() => db.close())
    } catch {
      return undefined
    }
  }
  return {
    get: (id) => run('readonly', (s) => s.get(id)),
    put: async (id, pack) => void (await run('readwrite', (s) => s.put(pack, id))),
    clear: async () => void (await run('readwrite', (s) => s.clear())),
  }
}

type Released = { stamp?: string; released?: number }

/** Should `next` replace the cached copy? A new pack version always does; the same version only when it has as many pages or more. */
export function betterRelease(cached: unknown, next: unknown): boolean {
  const a = cached as Released | undefined
  const b = next as Released
  return !a || a.stamp !== b.stamp || (b.released ?? 0) >= (a.released ?? 0)
}

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

/**
 * The engine's fetcher for one paid campaign: the server first, and the copy
 * on this device when there's no connection (or no sign-in).
 */
export function releaseFetcher(api: CommerceApi, cache: ReleaseCache, id: string, tz: () => string = zone) {
  return async (startDate?: string): Promise<unknown> => {
    try {
      const pack = await api.pages(id, startDate, tz())
      const cached = await cache.get(id)
      // A no-run answer (no pages) is only kept when there's nothing better.
      if (startDate ? betterRelease(cached, pack) : !cached) await cache.put(id, pack)
      return pack
    } catch (e) {
      if (e instanceof Offline || e instanceof SignedOut) {
        const cached = await cache.get(id)
        if (cached) return cached
      }
      throw e
    }
  }
}

function readLibrary(): LibraryEntry[] {
  const raw = readJSON<unknown>(LIBRARY_KEY, [])
  return Array.isArray(raw) ? (raw as LibraryEntry[]) : []
}

/**
 * Register library entries with the engine: catalog entry plus server
 * fetcher. Ids already in the catalog (a bundled campaign, or registered
 * earlier this session) are left alone.
 */
export function registerLibrary(entries: LibraryEntry[], api: CommerceApi, cache: ReleaseCache): string[] {
  const known = new Set(listCatalog().map((e) => e.id))
  const added: string[] = []
  for (const l of entries) {
    const e = l.entry as CampaignEntry
    if (!e || typeof e.id !== 'string') continue
    // Archived and free: the player's runs carry on, but it isn't offered for a new start.
    if (l.archived && l.access === 'free') markArchived(e.id)
    if (known.has(e.id)) continue
    registerCatalog(e)
    registerReleaseLoader(e.id, releaseFetcher(api, cache, e.id))
    added.push(e.id)
  }
  return added
}

/** Campaigns this player bought (or was given), as this device last heard: the Bookshop marks them Owned. */
export function ownedCampaigns(): Set<string> {
  return new Set(readLibrary().flatMap((l) => (l.access === 'owned' && typeof (l.entry as CampaignEntry)?.id === 'string' ? [(l.entry as CampaignEntry).id] : [])))
}

const api: CommerceApi | null = cloudConfig && commerceApiUrl ? commerceApi(cloudConfig, commerceApiUrl) : null
const cache: ReleaseCache | null = api && typeof indexedDB !== 'undefined' ? idbReleaseCache() : null

/** At start-up, before the desk loads: what this device remembers of the player's library. */
export function registerRememberedLibrary(): void {
  if (!api || !cache || !isSignedIn()) return
  registerLibrary(readLibrary(), api, cache)
}

/**
 * After sign-in: ask the server for the library, check each entry, remember
 * it, and register any new campaign. Offline, the remembered one stands.
 */
export async function refreshLibrary(): Promise<void> {
  if (!api || !cache || !isSignedIn()) return
  let lib: LibraryEntry[]
  try {
    lib = (await api.library()).campaigns
  } catch (e) {
    if (e instanceof Offline || e instanceof SignedOut) return
    throw e
  }
  const { entrySchema } = await import('@questender/engine/packSchema')
  const valid = lib.filter((l) => entrySchema.safeParse(l.entry).success)
  writeJSON(LIBRARY_KEY, valid) // no room: the library is fetched again next time
  registerLibrary(valid, api, cache)
}

/**
 * Tell the server a paid run starts (it checks the start date and keeps it).
 * Free campaigns need nothing. Throws an ApiError (or Offline) when it can't.
 */
export async function registerPaidRun(campaignId: string, startDate: string): Promise<void> {
  if (!isServerReleased(campaignId)) return
  if (!api) throw new Error('Paid campaigns need a connection to the game server.')
  await api.registerRun(campaignId, startDate, zone())
}

/** Forget the library and every released page on this device (sign-out, account deletion). */
export async function forgetPaidCampaigns(): Promise<void> {
  removeKey(LIBRARY_KEY)
  await cache?.clear()
}

/** Delete this player's commerce data on the server (runs and entitlements), with the account. */
export async function deleteCommerceData(): Promise<void> {
  await api?.deleteMe()
}
