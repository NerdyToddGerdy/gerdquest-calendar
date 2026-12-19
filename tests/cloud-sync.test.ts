import { describe, expect, it } from 'vitest'
import type { StoredState } from '@questender/engine/saveFormat'
import { emptyProgress, mergeProgress, syncProgress, type Progress } from '@questender/engine/progress'
import type { CalendarEntry } from '../src/calendarNotes'
import type { SlotMeta } from '../src/save'
import { createCloudSync, describeSyncError, emptyLedger, syncText, type Ledger, type LocalSide } from '../src/cloud/sync'
import { readCloudConfig, redirectUri } from '../src/cloud/config'
import { ApiError, Offline, SignInError, type RemoteSlotMeta, type SavesApi } from '../src/cloud/savesClient'
import { netFetch } from '../src/cloud/net'

// Cloud sync (#2 step 5), with two devices against one in-memory server that
// keeps revs like the real saves API (If-Match, 412 with the current meta).

function fakeServer() {
  const slots = new Map<string, { meta: RemoteSlotMeta; state: unknown }>()
  let calendar: CalendarEntry[] = []
  let progress: { progress: Progress; rev: number } | null = null
  let deleted = 0
  const api: SavesApi = {
    async listSlots() {
      return [...slots.values()].map((s) => s.meta)
    },
    async getSlot(id) {
      const s = slots.get(id)
      return s ? (structuredClone(s) as never) : null
    },
    async putSlot(id, body, rev) {
      const cur = slots.get(id)
      if ((cur?.meta.rev ?? 0) !== rev) return { ok: false, conflict: { error: 'conflict', rev: cur?.meta.rev ?? 0, meta: cur?.meta } }
      const next = (cur?.meta.rev ?? 0) + 1
      const s = body.state as unknown as StoredState
      slots.set(id, { meta: { slotId: id, campaignId: s.campaignId, startDate: s.startDate, heroName: body.heroName, updated: body.updated, rev: next }, state: structuredClone(body.state) })
      return { ok: true, rev: next }
    },
    async deleteSlot(id) {
      slots.delete(id)
    },
    async getCalendar() {
      return structuredClone(calendar)
    },
    async putCalendar(e) {
      calendar = structuredClone(e)
    },
    async getProgress() {
      return progress && structuredClone(progress)
    },
    async putProgress(p, rev) {
      if ((progress?.rev ?? 0) !== rev) return { ok: false, conflict: { error: 'conflict', rev: progress?.rev ?? 0 } }
      progress = { progress: structuredClone(p), rev: rev + 1 }
      return { ok: true, rev: rev + 1 }
    },
    async deleteMe() {
      slots.clear()
      calendar = []
      progress = null
      deleted++
    },
  }
  return { api, slots, calendar: () => calendar, progress: () => progress, deleted: () => deleted }
}

const stored = (campaignId: string, startDate: string, dayIndex: number) =>
  ({ version: 2, campaignId, startDate, dayIndex, jrnl: { v: 1, t: [] }, hero: { name: 'Wren' } }) as unknown as StoredState

function device(server: ReturnType<typeof fakeServer>, signedIn = () => true) {
  const slots = new Map<string, { meta: SlotMeta; state: StoredState }>()
  let calendar: CalendarEntry[] = []
  let progress = emptyProgress()
  let ledger: Ledger = emptyLedger()
  const local: LocalSide = {
    metas: () => [...slots.values()].map((s) => s.meta),
    read: (id) => slots.get(id)?.state ?? null,
    write: (meta, state) => slots.set(meta.slotId, { meta, state }),
    remove: (id) => void slots.delete(id),
    loadCalendar: () => calendar,
    saveCalendar: (e) => (calendar = e),
    loadProgress: () => progress,
    saveProgress: (p) => (progress = p),
  }
  const sync = createCloudSync({ api: server.api, local, ledger: { load: () => ledger, save: (l) => (ledger = structuredClone(l)) }, signedIn, delay: 0 })
  let clock = 1000
  return {
    sync,
    slots,
    /** Play a day: save the slot here, as save.ts does (a later `updated`). */
    play(campaignId: string, startDate: string, dayIndex: number) {
      const slotId = `${campaignId}-${startDate}`
      clock += 1000
      slots.set(slotId, { meta: { slotId, campaignId, startDate, heroName: 'Wren', updated: clock }, state: stored(campaignId, startDate, dayIndex) })
      return slotId
    },
    setClock: (n: number) => (clock = n),
    day: (id: string) => (slots.get(id)?.state as unknown as { dayIndex: number } | undefined)?.dayIndex,
    calendar: () => calendar,
    setCalendar: (e: CalendarEntry[]) => {
      calendar = e
      sync.calendarChanged()
    },
    progress: () => progress,
    setProgress: (p: Progress) => (progress = p),
  }
}

const tick = () => new Promise((r) => setTimeout(r, 5))

describe('cloud sync', () => {
  it('backs up this device on first sign-in and brings it to a second device', async () => {
    const server = fakeServer()
    const laptop = device(server)
    const id = laptop.play('brightwatch', '2026-11-23', 3)
    await laptop.sync.syncAll()
    expect(server.slots.get(id)?.meta).toMatchObject({ rev: 1, heroName: 'Wren' })

    const phone = device(server)
    const changes = await phone.sync.syncAll()
    expect(changes.slots).toEqual([id])
    expect(phone.day(id)).toBe(3)
  })

  it('sends a change soon after a save, and the other device picks it up', async () => {
    const server = fakeServer()
    const laptop = device(server)
    const phone = device(server)
    const id = laptop.play('brightwatch', '2026-11-23', 3)
    await laptop.sync.syncAll()
    await phone.sync.syncAll()

    phone.setClock(50_000)
    phone.play('brightwatch', '2026-11-23', 4)
    phone.sync.slotSaved(id)
    await tick()
    await phone.sync.flush()
    expect(server.slots.get(id)?.meta.rev).toBe(2)

    const seen: string[][] = []
    laptop.sync.onRemote((c) => seen.push(c.slots))
    await laptop.sync.syncAll()
    expect(laptop.day(id)).toBe(4)
    expect(seen).toEqual([[id]])
  })

  it('lets the newer copy win when both devices changed, never silently overwriting', async () => {
    const server = fakeServer()
    const laptop = device(server)
    const phone = device(server)
    const id = laptop.play('brightwatch', '2026-11-23', 3)
    await laptop.sync.syncAll()
    await phone.sync.syncAll()

    laptop.setClock(10_000)
    laptop.play('brightwatch', '2026-11-23', 4) // older change
    phone.setClock(20_000)
    phone.play('brightwatch', '2026-11-23', 5) // newer change
    await phone.sync.syncAll()
    // The laptop's write is refused (stale rev) and it takes the phone's newer copy.
    laptop.sync.slotSaved(id)
    await tick()
    await laptop.sync.flush()
    expect(laptop.day(id)).toBe(5)
    expect(server.slots.get(id)?.meta.rev).toBe(2)
  })

  it('removes a campaign deleted on another device, and deletes in the cloud what was deleted here', async () => {
    const server = fakeServer()
    const laptop = device(server)
    const phone = device(server)
    const id = laptop.play('brightwatch', '2026-11-23', 3)
    await laptop.sync.syncAll()
    await phone.sync.syncAll()

    phone.slots.delete(id)
    phone.sync.slotDeleted(id)
    await tick()
    await phone.sync.flush()
    expect(server.slots.has(id)).toBe(false)

    const changes = await laptop.sync.syncAll()
    expect(changes.removed).toEqual([id])
    expect(laptop.slots.has(id)).toBe(false)
  })

  it('keeps a campaign changed here even if another device deleted it', async () => {
    const server = fakeServer()
    const laptop = device(server)
    const id = laptop.play('brightwatch', '2026-11-23', 3)
    await laptop.sync.syncAll()
    server.slots.delete(id)
    laptop.play('brightwatch', '2026-11-23', 4)
    await laptop.sync.syncAll()
    expect(server.slots.get(id)?.meta.rev).toBe(1)
    expect(laptop.day(id)).toBe(4)
  })

  it('merges calendar notes once, then the last change wins so deleted notes stay deleted', async () => {
    const server = fakeServer()
    const laptop = device(server)
    const phone = device(server)
    laptop.setCalendar([{ id: 'a', date: '2026-12-01', text: 'Game night' }])
    phone.setCalendar([{ id: 'b', date: '2026-12-02', text: 'Dentist' }])
    await laptop.sync.syncAll()
    await phone.sync.syncAll()
    expect(phone.calendar().map((e) => e.id)).toEqual(['b', 'a'])
    await laptop.sync.syncAll()
    expect(laptop.calendar().map((e) => e.id).sort()).toEqual(['a', 'b'])

    phone.setCalendar(phone.calendar().filter((e) => e.id !== 'a'))
    await phone.sync.syncAll()
    await laptop.sync.syncAll()
    expect(laptop.calendar().map((e) => e.id)).toEqual(['b'])
  })

  it('merges progress so nothing earned on either device is lost', async () => {
    const server = fakeServer()
    const laptop = device(server)
    const phone = device(server)
    laptop.setProgress({ ...emptyProgress(), days: ['2026-11-20'] })
    phone.setProgress({ ...emptyProgress(), days: ['2026-11-21'] })
    await laptop.sync.syncAll()
    const changes = await phone.sync.syncAll()
    expect(changes.progress?.days).toEqual(['2026-11-20', '2026-11-21'])
    await laptop.sync.syncAll()
    expect(laptop.progress().days).toEqual(['2026-11-20', '2026-11-21'])
    expect(server.progress()?.rev).toBe(2)
  })

  it('settles when another device recorded days after this one’s today, instead of syncing forever', async () => {
    // A device whose clock is ahead (a later date) saves a day this device hasn't reached yet.
    const server = fakeServer()
    const ahead = device(server)
    ahead.setProgress({ ...emptyProgress(), days: ['2026-12-18', '2027-01-07'] })
    await ahead.sync.syncAll()
    // This device does what the app does: take what the sync brought, settle it for today, and sync again if that changed it.
    const here = device(server)
    let syncs = 0
    for (let changed = true; changed && syncs < 6; ) {
      syncs++
      const got = await here.sync.syncAll()
      if (got.progress) here.setProgress(mergeProgress(here.progress(), got.progress))
      const settled = syncProgress(here.progress(), [], '2026-12-19')
      changed = settled !== here.progress() || !!got.progress
      here.setProgress(settled)
    }
    expect(syncs).toBeLessThanOrEqual(2)
    expect(here.progress().days).toEqual(['2026-12-18', '2027-01-07'])
    expect(server.progress()?.progress.days).toEqual(['2026-12-18', '2027-01-07'])
  })

  it('merges a cloud progress record saved by an older version (before looks), and brings it up to date', async () => {
    const server = fakeServer()
    const laptop = device(server)
    // An early record: no looks, look choice, started or finished.
    const { looks: _l, lookChoice: _c, started: _s, finished: _f, ...old } = { ...emptyProgress(), days: ['2026-11-20'] }
    await server.api.putProgress(old as unknown as Progress, 0)
    laptop.setProgress({ ...emptyProgress(), days: ['2026-11-21'] })
    await laptop.sync.syncAll()
    expect(laptop.sync.status().phase).toBe('idle')
    expect(laptop.progress().days).toEqual(['2026-11-20', '2026-11-21'])
    expect(server.progress()?.progress.looks).toEqual([])
  })

  it('does nothing while signed out', async () => {
    const server = fakeServer()
    const laptop = device(server, () => false)
    laptop.play('brightwatch', '2026-11-23', 3)
    await laptop.sync.syncAll()
    expect(server.slots.size).toBe(0)
  })

  it('reports offline without losing anything, and catches up later', async () => {
    const server = fakeServer()
    let down = true
    const flaky: SavesApi = { ...server.api, listSlots: () => (down ? Promise.reject(new Offline(new TypeError('Failed to fetch'))) : server.api.listSlots()) }
    const laptop = device({ ...server, api: flaky })
    const id = laptop.play('brightwatch', '2026-11-23', 3)
    await laptop.sync.syncAll()
    expect(laptop.sync.status().phase).toBe('offline')
    down = false
    await laptop.sync.syncAll()
    expect(laptop.sync.status().phase).toBe('idle')
    expect(server.slots.has(id)).toBe(true)
  })

  it('calls a bug an error, not offline, and keeps the last sync time', async () => {
    const server = fakeServer()
    let broken = false
    const api: SavesApi = { ...server.api, getProgress: () => (broken ? Promise.reject(new TypeError('x is undefined')) : server.api.getProgress()) }
    const phone = device({ ...server, api })
    phone.play('brightwatch', '2026-11-23', 3)
    await phone.sync.syncAll()
    const last = phone.sync.status().lastSync
    expect(last).not.toBeNull()
    broken = true
    const err = console.error
    console.error = () => {}
    await phone.sync.syncAll()
    console.error = err
    expect(phone.sync.status()).toMatchObject({ phase: 'error', lastSync: last })
    expect(syncText(phone.sync.status())).toMatch(/^Couldn’t sync your progress: the game hit a bug \(TypeError: x is undefined\)\. Your play is safe on this device\..* Last synced at /)
  })

  it('says what it was syncing and who failed', () => {
    expect(describeSyncError(new ApiError(503, null), 'campaigns')).toBe(
      'The save server had a problem while syncing your campaigns (error 503). Your play is safe on this device. Try again in a few minutes.',
    )
    expect(describeSyncError(new ApiError(400, { error: 'bad_request', detail: 'x' }), 'calendar notes')).toBe(
      'The save server turned down your calendar notes (error 400, bad_request). Your play is safe on this device.',
    )
    expect(describeSyncError(new ApiError(413, null), 'campaigns')).toMatch(/^A campaign is too big to back up/)
    expect(describeSyncError(new SignInError(500), 'campaigns')).toMatch(/^Couldn’t renew your sign-in: the sign-in service answered 500\./)
    expect(describeSyncError(new Offline(), 'progress')).toBe('Couldn’t reach the save server.')
    expect(describeSyncError('boom', null)).toMatch(/^Couldn’t sync your saves: the game hit a bug \(boom\)/)
    expect(describeSyncError(new Error('y'.repeat(300)), 'progress').length).toBeLessThan(260)
  })

  it('names the step a failing sync stopped at', async () => {
    const server = fakeServer()
    const api: SavesApi = { ...server.api, putCalendar: () => Promise.reject(new ApiError(500, null)) }
    const phone = device({ ...server, api })
    const err = console.error
    console.error = () => {}
    await phone.sync.syncAll()
    console.error = err
    expect(phone.sync.status().error).toMatch(/while syncing your calendar notes \(error 500\)/)
  })

  it('says when it last synced while offline', () => {
    const text = syncText({ phase: 'offline', lastSync: new Date(2026, 10, 30, 15, 42).getTime() })
    expect(text).toMatch(/^Couldn’t reach the save server just now\. Last synced at 3:42/)
    expect(syncText({ phase: 'offline', lastSync: null })).not.toMatch(/Last synced/)
  })
})

describe('network retries', () => {
  const ok = new Response('{}', { status: 200 })
  it('tries a dropped request again, then answers', async () => {
    let calls = 0
    const f = (async () => {
      if (++calls < 3) throw new TypeError('Load failed')
      return ok
    }) as typeof fetch
    expect(await netFetch('u', {}, [0, 0], f)).toBe(ok)
    expect(calls).toBe(3)
  })
  it('gives up as Offline', async () => {
    let calls = 0
    const f = (async () => {
      calls++
      throw new TypeError('Load failed')
    }) as typeof fetch
    await expect(netFetch('u', {}, [0, 0], f)).rejects.toBeInstanceOf(Offline)
    expect(calls).toBe(3)
  })
  it('never retries a server answer, even an error', async () => {
    let calls = 0
    const f = (async () => {
      calls++
      return new Response('', { status: 500 })
    }) as typeof fetch
    expect((await netFetch('u', {}, [0, 0], f)).status).toBe(500)
    expect(calls).toBe(1)
  })
})

describe('cloud config', () => {
  it('is off unless every public value is set', () => {
    expect(readCloudConfig({})).toBeNull()
    expect(readCloudConfig({ VITE_CLOUD_API_URL: 'https://x', VITE_CLOUD_AUTH_URL: 'https://gq.auth.us-east-1.amazoncognito.com' })).toBeNull()
    expect(
      readCloudConfig({ VITE_CLOUD_API_URL: 'https://api.example/', VITE_CLOUD_AUTH_URL: 'https://gq.auth.us-east-1.amazoncognito.com/', VITE_CLOUD_CLIENT_ID: 'abc' }),
    ).toEqual({ apiUrl: 'https://api.example', authUrl: 'https://gq.auth.us-east-1.amazoncognito.com', clientId: 'abc', region: 'us-east-1' })
  })

  it('returns players to the page they signed in from', () => {
    expect(redirectUri({ origin: 'https://nerdytoddgerdy.github.io', pathname: '/gerdquest-calendar/play/index.html' })).toBe('https://nerdytoddgerdy.github.io/gerdquest-calendar/play/')
    expect(redirectUri({ origin: 'http://localhost:5173', pathname: '/play/' })).toBe('http://localhost:5173/play/')
  })
})
