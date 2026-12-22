// Cloud sync (#2 step 5). This device stays the source the game plays from:
// everything is saved here first, exactly as without an account, and sync
// copies it to and from the saves API in the background. Offline play is
// unchanged; sync catches up when the connection is back.
//
// Slots: last writer wins, by the time each copy was last changed. A ledger
// remembers each slot's server rev and change time as of the last sync, so
// sync can tell "changed here", "changed elsewhere" and "deleted elsewhere"
// apart. The server's rev check (If-Match) means two devices never silently
// overwrite each other: a stale write gets 412 and is decided again.
// Progress: merged (union of days, achievements and unlocks), never lost.
// Calendar notes: merged on the first sync, then the last device to change
// them wins (so a deleted note stays deleted).
import type { PutSlot } from '@gerdquest/api-types/saves'
import type { Progress } from '@questender/engine/progress'
import { mergeProgress, sanitizeProgress } from '@questender/engine/progress'
import { isStored, type StoredState } from '@questender/engine/saveFormat'
import { mergeEntries, type CalendarEntry } from '../calendarNotes'
import type { SlotMeta } from '../save'
import { ApiError, Offline, SignedOut, SignInError, type RemoteSlotMeta, type SavesApi } from './savesClient'

/** This device's saves, as sync sees them. */
export interface LocalSide {
  metas(): SlotMeta[]
  read(slotId: string): unknown
  /** False when this device couldn't store it (its storage is full or blocked). */
  write(meta: SlotMeta, stored: StoredState): boolean
  remove(slotId: string): void
  loadCalendar(): CalendarEntry[]
  /** Write notes that came from the cloud (must not count as a local change). */
  saveCalendar(entries: CalendarEntry[]): void
  loadProgress(): Progress
  saveProgress(p: Progress): void
}

export interface Ledger {
  slots: Record<string, { rev: number; updated: number }>
  /** The calendar has been merged with the cloud once (later syncs don't merge). */
  calendarSynced: boolean
  /** Notes changed here since they were last sent. */
  calendarDirty: boolean
}

export const emptyLedger = (): Ledger => ({ slots: {}, calendarSynced: false, calendarDirty: false })

/** What changed on this device because of the cloud; the game shows it without a reload. */
export interface RemoteChanges {
  /** Slots added or replaced from the cloud. */
  slots: string[]
  /** Slots deleted on another device. */
  removed: string[]
  /** Progress after merging in the cloud's copy, when that changed anything. */
  progress?: Progress
}

export type SyncStatus = { phase: 'idle' | 'syncing' | 'offline' | 'error'; lastSync: number | null; error?: string }

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export function syncText(s: SyncStatus): string {
  if (s.phase === 'syncing') return 'Syncing…'
  const last = s.lastSync === null ? '' : ` Last synced at ${clock(s.lastSync)}.`
  if (s.phase === 'offline') return `Couldn’t reach the save server just now.${last} Your changes are safe on this device and will sync on their own.`
  if (s.phase === 'error') return `${s.error ?? 'Sync stopped. Try again later.'}${last}`
  if (s.lastSync === null) return 'Not synced yet.'
  return `Synced at ${clock(s.lastSync)}.`
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Which of two stored campaigns has been played further: finished, then page. Null when level (or unreadable). */
export function aheadOf(a: unknown, b: unknown): 'a' | 'b' | null {
  const at = (x: unknown) => {
    const s = (x && typeof x === 'object' ? x : {}) as { finished?: unknown; dayIndex?: unknown }
    return [s.finished ? 1 : 0, typeof s.dayIndex === 'number' ? s.dayIndex : -1] as const
  }
  const [fa, da] = at(a)
  const [fb, db] = at(b)
  if (fa !== fb) return fa > fb ? 'a' : 'b'
  if (da !== db) return da > db ? 'a' : 'b'
  return null
}

/** What a sync was doing when it stopped, in the player's words. */
export type SyncStep = 'campaigns' | 'calendar notes' | 'progress'

const SAFE = 'Your play is safe on this device.'

/**
 * Why a sync stopped, for Settings: what it was syncing, who failed (the
 * connection, the sign-in service, the save server, or the game itself) and
 * what to do. A bug's own message is included, so a report can quote it.
 */
export function describeSyncError(e: unknown, step: SyncStep | null): string {
  const what = step ? `your ${step}` : 'your saves'
  if (e instanceof Offline) return 'Couldn’t reach the save server.'
  if (e instanceof ApiError && e.status === 413) return `A campaign is too big to back up (over 256 KB). ${SAFE}`
  if (e instanceof SignInError) return `Couldn’t renew your sign-in: the sign-in service answered ${e.status}. ${SAFE} Try again in a few minutes.`
  if (e instanceof ApiError && e.status >= 500) return `The save server had a problem while syncing ${what} (error ${e.status}). ${SAFE} Try again in a few minutes.`
  if (e instanceof ApiError) return `The save server turned down ${what} (error ${e.status}${e.code ? `, ${e.code}` : ''}). ${SAFE}`
  const raw = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  const detail = raw.length > 120 ? `${raw.slice(0, 119)}…` : raw
  return `Couldn’t sync ${what}: the game hit a bug (${detail}). ${SAFE} If it keeps happening, tell us this message.`
}

/** One copy of a campaign, as the question about two copies shows it. */
export interface SlotSide {
  /** The page it's on (0-based), or null when unreadable. */
  dayIndex: number | null
  finished: boolean
  /** When it was last saved (ms since epoch). */
  updated: number
  heroName: string
}

/**
 * Two different copies of one campaign: this device's and the account's, both
 * changed since they last matched (or never synced here, as on a first
 * sign-in). Sync leaves it alone on both sides until the player chooses.
 */
export interface SlotConflict {
  slotId: string
  campaignId: string
  startDate: string
  mine: SlotSide
  theirs: SlotSide
  /** Which copy has been played further (finished, then page), as a hint; null when level. */
  further: 'mine' | 'theirs' | null
}

export interface CloudSync {
  /** A full two-way sync. Calls are queued, never run at once. */
  syncAll(): Promise<RemoteChanges>
  /** A campaign was saved here: send it soon. */
  slotSaved(slotId: string): void
  /** A campaign was deleted here: delete it in the cloud too. */
  slotDeleted(slotId: string): void
  calendarChanged(): void
  progressChanged(): void
  /** Send anything waiting now (e.g. the page is being hidden). */
  flush(): Promise<void>
  /** Forget what was synced (sign-out; the account clears its own copy from the device, see forgetDesk.ts). */
  reset(): void
  /** Delete everything the cloud keeps for this player. */
  deleteCloudData(): Promise<void>
  status(): SyncStatus
  /** Campaigns with two different copies, waiting for the player to choose (the same array until one changes). */
  conflicts(): SlotConflict[]
  /** Keep this device's copy (it replaces the account's) or the account's (it replaces this device's). */
  choose(slotId: string, keep: 'mine' | 'theirs'): Promise<RemoteChanges>
  subscribe(fn: () => void): () => void
  onRemote(fn: (c: RemoteChanges) => void): () => void
}

export interface SyncOptions {
  api: SavesApi
  local: LocalSide
  ledger: { load(): Ledger; save(l: Ledger): void }
  /** Only syncs while this is true. */
  signedIn: () => boolean
  /** How long to wait after a change before sending it (ms). */
  delay?: number
  now?: () => number
}

export function createCloudSync({ api, local, ledger: store, signedIn, delay = 2000, now = Date.now }: SyncOptions): CloudSync {
  let ledger = store.load()
  let status: SyncStatus = { phase: 'idle', lastSync: null }
  const listeners = new Set<() => void>()
  const remoteListeners = new Set<(c: RemoteChanges) => void>()
  const setStatus = (s: SyncStatus) => {
    status = s
    listeners.forEach((fn) => fn())
  }
  const saveLedger = () => store.save(ledger)
  const conflicts = new Map<string, SlotConflict>()
  let conflictList: SlotConflict[] = []
  const conflictsChanged = () => {
    conflictList = [...conflicts.values()].sort((a, b) => a.slotId.localeCompare(b.slotId))
    listeners.forEach((fn) => fn())
  }
  const settled = (slotId: string) => {
    if (conflicts.delete(slotId)) conflictsChanged()
  }
  const announce = (c: RemoteChanges) => {
    if (c.slots.length || c.removed.length || c.progress) remoteListeners.forEach((fn) => fn(c))
  }

  // One thing at a time: syncs and pushes queue behind each other.
  let queue: Promise<unknown> = Promise.resolve()
  function serial<T>(job: () => Promise<T>): Promise<T> {
    const run = queue.then(job, job)
    queue = run.catch(() => {})
    return run
  }

  type Fetched = NonNullable<Awaited<ReturnType<SavesApi['getSlot']>>>

  /**
   * Was this device's copy saved since it last matched the account's? Any other
   * time counts, not only a later one: the time in the ledger may come from
   * another device, whose clock can be ahead of this one's.
   */
  const changedHere = (meta: SlotMeta) => ledger.slots[meta.slotId]?.updated !== meta.updated

  /** Bring down the account's copy, unless the player played on here while it downloaded: then it's two copies (see resolve). */
  async function pull(slotId: string, changes: RemoteChanges) {
    const got = await api.getSlot(slotId)
    if (!got) return
    const meta = local.metas().find((m) => m.slotId === slotId)
    if (meta && changedHere(meta)) return resolve(slotId, changes, got)
    take(slotId, changes, got)
  }

  /** Put the account's copy on this device, over whatever is here. */
  function take(slotId: string, changes: RemoteChanges, got: Fetched) {
    const { rev, ...meta } = got.meta
    // Not stored (no room): don't note it as synced, or the old copy here would look like newer play. The next sync tries again.
    if (!local.write(meta, got.state as unknown as StoredState)) return
    ledger.slots[slotId] = { rev, updated: meta.updated }
    changes.slots.push(slotId)
    settled(slotId)
  }

  /**
   * Both copies changed since they last matched, or this device never synced
   * the slot (a first sign-in). The same game on both: just note it as synced.
   * Different: neither replaces the other; the player is asked (see choose).
   * Never the later save by itself, since a stale device re-saving its old
   * copy is "later".
   */
  async function resolve(slotId: string, changes: RemoteChanges, fetched?: Fetched) {
    const got = fetched ?? (await api.getSlot(slotId))
    const meta = local.metas().find((m) => m.slotId === slotId)
    const raw = local.read(slotId)
    if (!got) {
      if (meta) await push(slotId, changes, 0)
      return
    }
    if (!meta || !isStored(raw)) return take(slotId, changes, got)
    if (same(got.state, raw)) {
      ledger.slots[slotId] = { rev: got.meta.rev, updated: meta.updated }
      settled(slotId)
      return
    }
    const side = (state: unknown, updated: number, heroName: string): SlotSide => {
      const st = state as { dayIndex?: unknown; finished?: unknown }
      return { dayIndex: typeof st.dayIndex === 'number' ? st.dayIndex : null, finished: !!st.finished, updated, heroName }
    }
    const lead = aheadOf(raw, got.state)
    conflicts.set(slotId, {
      slotId,
      campaignId: meta.campaignId,
      startDate: meta.startDate,
      mine: side(raw, meta.updated, meta.heroName),
      theirs: side(got.state, got.meta.updated, got.meta.heroName),
      further: lead === 'a' ? 'mine' : lead === 'b' ? 'theirs' : null,
    })
    conflictsChanged()
  }

  /** Send this device's copy of a slot. Refused (the account's copy moved on): see resolve. */
  async function push(slotId: string, changes: RemoteChanges, rev = ledger.slots[slotId]?.rev ?? 0) {
    const meta = local.metas().find((m) => m.slotId === slotId)
    const raw = local.read(slotId)
    // An old (v1) slot is sent once the game has upgraded it on load.
    if (!meta || !isStored(raw)) return
    const body: PutSlot = { heroName: meta.heroName, updated: meta.updated, state: raw as unknown as PutSlot['state'] }
    const res = await api.putSlot(slotId, body, rev)
    if (res.ok) {
      ledger.slots[slotId] = { rev: res.rev, updated: meta.updated }
      settled(slotId)
      return
    }
    await resolve(slotId, changes)
  }

  async function syncSlots(changes: RemoteChanges) {
    const remote = new Map<string, RemoteSlotMeta>((await api.listSlots()).map((m) => [m.slotId, m]))
    for (const id of new Set([...remote.keys(), ...local.metas().map((m) => m.slotId), ...Object.keys(ledger.slots)])) {
      // Read afresh each time: the player may have played on while the slots before this one synced.
      const L = local.metas().find((m) => m.slotId === id)
      const R = remote.get(id)
      const K = ledger.slots[id]
      if (L && R) {
        const remoteChanged = !K || K.rev !== R.rev
        const localChanged = changedHere(L)
        if (remoteChanged && localChanged) await resolve(id, changes)
        else if (remoteChanged) await pull(id, changes)
        else if (localChanged) await push(id, changes)
      } else if (L) {
        // Gone from the cloud: deleted on another device, unless it changed here since.
        if (K && !changedHere(L)) {
          local.remove(id)
          delete ledger.slots[id]
          changes.removed.push(id)
        } else {
          delete ledger.slots[id]
          await push(id, changes)
        }
      } else if (R) {
        // Only in the cloud: new from elsewhere, or deleted here while it couldn't be sent.
        if (K && K.rev === R.rev) {
          await api.deleteSlot(id)
          delete ledger.slots[id]
        } else await pull(id, changes)
      } else delete ledger.slots[id]
    }
  }

  /** Counts note changes on this device, so a sync can tell that one landed while it waited on the network. */
  let calendarEdits = 0
  async function syncCalendar() {
    if (!ledger.calendarSynced) {
      const theirs = await api.getCalendar()
      const mine = local.loadCalendar()
      const merged = mergeEntries(mine, theirs)
      if (!same(merged, mine)) local.saveCalendar(merged)
    } else if (!ledger.calendarDirty) {
      const theirs = await api.getCalendar()
      // Still nothing changed here: take the account's notes. Otherwise a note was just written: send ours below.
      if (!ledger.calendarDirty) {
        if (!same(theirs, local.loadCalendar())) local.saveCalendar(theirs)
        return
      }
    }
    const sent = calendarEdits
    await api.putCalendar(local.loadCalendar())
    ledger.calendarSynced = true
    // A note changed while these were being sent is still to send.
    if (calendarEdits === sent) ledger.calendarDirty = false
  }

  let lastProgress = ''
  async function syncProgress(changes: RemoteChanges) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const theirs = await api.getProgress()
      // Read after the download, so what was earned meanwhile is merged too.
      const mine = local.loadProgress()
      // The cloud's copy may come from an older version of the game (before looks, say): read it as the device reads its own.
      const merged = theirs ? mergeProgress(mine, sanitizeProgress(theirs.progress)) : mine
      if (!same(merged, mine)) {
        local.saveProgress(merged)
        changes.progress = merged
      }
      if (theirs && same(merged, theirs.progress)) {
        lastProgress = JSON.stringify(merged)
        return
      }
      const res = await api.putProgress(merged, theirs?.rev ?? 0)
      if (res.ok) {
        lastProgress = JSON.stringify(merged)
        return
      }
    }
  }

  let step: SyncStep | null = null
  async function guarded(job: (changes: RemoteChanges) => Promise<void>): Promise<RemoteChanges> {
    const changes: RemoteChanges = { slots: [], removed: [] }
    if (!signedIn()) return changes
    step = null
    setStatus({ ...status, phase: 'syncing', error: undefined })
    try {
      await job(changes)
      setStatus({ phase: 'idle', lastSync: now() })
    } catch (e) {
      if (e instanceof SignedOut) setStatus({ phase: 'idle', lastSync: status.lastSync })
      else {
        // Only a request that never got an answer is "offline"; anything else is a real error, never hidden as one.
        if (!(e instanceof Offline)) console.error('cloud sync failed', e)
        setStatus({ phase: e instanceof Offline ? 'offline' : 'error', lastSync: status.lastSync, error: describeSyncError(e, step) })
      }
    } finally {
      saveLedger()
      announce(changes)
    }
    return changes
  }

  const pendingSlots = new Set<string>()
  const pendingDeletes = new Set<string>()
  let pendingCalendar = false
  let pendingProgress = false
  let timer: ReturnType<typeof setTimeout> | null = null

  function sendPending(): Promise<RemoteChanges> {
    if (timer) clearTimeout(timer)
    timer = null
    return serial(() =>
      guarded(async (changes) => {
        step = 'campaigns'
        for (const id of [...pendingDeletes]) {
          pendingDeletes.delete(id)
          await api.deleteSlot(id)
          delete ledger.slots[id]
        }
        for (const id of [...pendingSlots]) {
          pendingSlots.delete(id)
          await push(id, changes)
        }
        if (pendingCalendar) {
          step = 'calendar notes'
          pendingCalendar = false
          await syncCalendar()
        }
        if (pendingProgress) {
          step = 'progress'
          pendingProgress = false
          if (JSON.stringify(local.loadProgress()) !== lastProgress) await syncProgress(changes)
        }
      }),
    )
  }
  const soon = () => {
    if (!signedIn()) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void sendPending(), delay)
  }

  return {
    syncAll: () =>
      serial(() =>
        guarded(async (changes) => {
          step = 'campaigns'
          await syncSlots(changes)
          step = 'calendar notes'
          await syncCalendar()
          step = 'progress'
          await syncProgress(changes)
        }),
      ),
    slotSaved(id) {
      pendingSlots.add(id)
      soon()
    },
    slotDeleted(id) {
      pendingSlots.delete(id)
      if (ledger.slots[id]) pendingDeletes.add(id)
      soon()
    },
    calendarChanged() {
      calendarEdits++
      ledger.calendarDirty = true
      saveLedger()
      pendingCalendar = true
      soon()
    },
    progressChanged() {
      pendingProgress = true
      soon()
    },
    async flush() {
      if (timer) await sendPending()
    },
    conflicts: () => conflictList,
    choose: (slotId, keep) =>
      serial(() =>
        guarded(async (changes) => {
          if (!conflicts.has(slotId)) return
          step = 'campaigns'
          if (keep === 'theirs') {
            const theirs = await api.getSlot(slotId)
            if (theirs) take(slotId, changes, theirs)
            return
          }
          // Over the account's copy as it is now; if it moved on again meanwhile, that's asked about anew.
          const got = await api.getSlot(slotId)
          await push(slotId, changes, got?.meta.rev ?? 0)
        }),
      ),
    reset() {
      if (timer) clearTimeout(timer)
      timer = null
      conflicts.clear()
      conflictsChanged()
      pendingSlots.clear()
      pendingDeletes.clear()
      pendingCalendar = pendingProgress = false
      lastProgress = ''
      ledger = emptyLedger()
      saveLedger()
      setStatus({ phase: 'idle', lastSync: null })
    },
    deleteCloudData: () =>
      serial(async () => {
        await api.deleteMe()
      }),
    status: () => status,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    onRemote(fn) {
      remoteListeners.add(fn)
      return () => remoteListeners.delete(fn)
    },
  }
}
