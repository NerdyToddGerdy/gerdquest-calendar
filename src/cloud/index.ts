// The one cloud sync for this page, when cloud saves are configured (see
// config.ts). Signed out, or without config, nothing here touches the network.
import { useSyncExternalStore } from 'react'
import { CALENDAR_EVENT, loadEntries, saveEntries } from '../calendarNotes'
import { loadProgress, saveProgress } from '../progressStore'
import { deleteSlot, listSlots, readStoredSlot, writeStoredSlot } from '../save'
import { clearLapsed, completeSignIn, deleteUser, lapsedAccount, logoutUrl, takeLinkTokens, takeSignInError, isSignedIn, signedInCreator, signedInEmail, signedInGoogle, signedInSub, signIn, signOut, subscribeAuth } from './auth'
import { finishLink, startLink } from './link'
import { track } from '../analytics'
import { cloudConfig, identityApiUrl, studioApiUrl } from './config'
import { savesApi } from './savesClient'
import { createCloudSync, emptyLedger, type CloudSync, type Ledger, type RemoteChanges, type SlotConflict, type SyncStatus } from './sync'
import { setSignInWelcome, welcomeFor } from './welcome'
import { deleteCommerceData, forgetPaidCampaigns, refreshLibrary } from '../paidCampaigns'
import { deleteStudioData } from './studioData'
import { readJSON, writeJSON } from '../storage'
import { clearDesk, finishForgetDesk, forgetDesk } from './forgetDesk'
import { settleLapsed } from './lapsed'

const LEDGER_KEY = 'gerdquest.cloud.ledger'

// Notes written by sync itself are not a local change to send back.
let applyingRemote = false

function makeSync(): CloudSync | null {
  if (!cloudConfig) return null
  const sync = createCloudSync({
    api: savesApi(cloudConfig),
    signedIn: isSignedIn,
    local: {
      metas: listSlots,
      read: readStoredSlot,
      write: writeStoredSlot,
      remove: deleteSlot,
      loadCalendar: loadEntries,
      saveCalendar(entries) {
        applyingRemote = true
        try {
          saveEntries(entries)
        } finally {
          applyingRemote = false
        }
      },
      loadProgress,
      saveProgress,
    },
    ledger: {
      load() {
        return { ...emptyLedger(), ...readJSON<Partial<Ledger>>(LEDGER_KEY, {}) }
      },
      save(l) {
        writeJSON(LEDGER_KEY, l)
      },
    },
  })
  window.addEventListener(CALENDAR_EVENT, () => {
    if (!applyingRemote) sync.calendarChanged()
  })
  // Back online after a failed sync: try again without waiting for a tap.
  window.addEventListener('online', () => {
    if (sync.status().phase === 'offline') void sync.syncAll()
  })
  // Leaving the page: send what's waiting rather than wait for the timer.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void sync.flush()
  })
  return sync
}

// A sign-out's clearing, finished before the desk loads (see forgetDesk.ts).
finishForgetDesk()

export const cloud: CloudSync | null = makeSync()

/** Finish a sign-in redirect, then bring this device up to date (bounded, so play never waits long). */
/**
 * Whether opening the game has cloud work to do first: finishing a sign-in
 * redirect, or syncing a signed-in player. Signed-out players (most of them)
 * go straight to their desk.
 */
export function cloudStartupNeeded(): boolean {
  if (!cloud) return false
  const q = new URLSearchParams(location.search)
  return isSignedIn() || q.has('code') || q.has('error')
}

let starting: Promise<void> | null = null
export function startCloud(waitMs = 6000): Promise<void> {
  return (starting ??= start(waitMs))
}

async function start(waitMs: number): Promise<void> {
  if (!cloudConfig || !cloud) return
  let fresh = false
  try {
    fresh = await completeSignIn(cloudConfig)
    if (fresh) track({ event: 'signed_in' })
    // Back after a sign-in ran out: the same account keeps its desk; another account doesn't inherit it.
    if (fresh) settleLapsed(signedInSub(), { reset: () => cloud.reset(), clear: clearDesk })
    const other = takeLinkTokens()
    if (other && identityApiUrl) await finishLink(cloudConfig, identityApiUrl, other, () => void cloud?.syncAll().catch(() => {}))
  } catch (e) {
    console.warn("Couldn't finish signing in:", e)
  }
  if (!isSignedIn()) return
  let changes: RemoteChanges | null = null
  await Promise.race([
    Promise.all([
      cloud.syncAll().then((c) => {
        changes = c
      }),
      // Paid campaigns (#3): in the catalog before synced runs of them are read.
      refreshLibrary().catch((e: unknown) => console.warn("Couldn't load your library:", e)),
    ]).then(() => {
      startupSynced = true
    }),
    new Promise((r) => setTimeout(r, waitMs)),
  ])
  // A sign-in just finished and the first sync has run: let the desk say so, once (#17).
  if (fresh) setSignInWelcome(welcomeFor(changes, cloud.status().phase, listSlots().length))
}

let startupSynced = false
/** Whether the start-up sync finished before the game opened (so the game already has its result). */
export const syncedAtStartup = () => startupSynced

export { takeSignInError }
export { takeSignInWelcome, type SignInWelcome } from './welcome'
export { takeAccountNotice, type AccountNotice } from './link'

export interface AccountView {
  available: boolean
  email: string | null
  sync: SyncStatus
  /** How Google relates to the signed-in account (null when signed out). */
  google: 'none' | 'only' | 'linked' | null
  /** Whether "Link Google" is offered (the account API is configured). */
  canLink: boolean
  /** The account has creator access and this build has the studio: Settings links the creator page. */
  creator: boolean
  /** Signed out because the sign-in ran out (not by choice): that account's email ('' if unknown), else null. */
  lapsed: string | null
}

const NO_SYNC: SyncStatus = { phase: 'idle', lastSync: null }
function lapsedView(): string | null {
  if (isSignedIn()) return null
  const l = lapsedAccount()
  return l ? (l.email ?? '') : null
}
let last: AccountView | null = null
function snapshot(): AccountView {
  const next: AccountView = {
    available: !!cloud,
    email: cloud ? signedInEmail() : null,
    sync: cloud?.status() ?? NO_SYNC,
    google: cloud ? signedInGoogle() : null,
    canLink: !!cloud && !!identityApiUrl,
    creator: !!cloud && !!studioApiUrl && signedInCreator(),
    lapsed: lapsedView(),
  }
  if (last && (Object.keys(next) as (keyof AccountView)[]).every((k) => last![k] === next[k])) return last
  return (last = next)
}
function subscribe(fn: () => void) {
  const a = subscribeAuth(fn)
  const b = cloud?.subscribe(fn)
  return () => {
    a()
    b?.()
  }
}

const NO_CONFLICTS: SlotConflict[] = []
/** Campaigns with a different copy here and in the account, waiting for the player to choose one. */
export function useConflicts(): SlotConflict[] {
  return useSyncExternalStore(subscribe, () => cloud?.conflicts() ?? NO_CONFLICTS, () => NO_CONFLICTS)
}
export type { SlotConflict }

/** Who is signed in and how sync is going, for Settings. */
export function useAccount(): AccountView {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/**
 * Is a player signed in? Their account keeps and syncs their saves, so save
 * export and import are offered only to signed-out players.
 */
export function useSignedIn(): boolean {
  return useAccount().email !== null
}

export const account = {
  signIn: () => (cloudConfig ? signIn(cloudConfig) : Promise.resolve()),
  /**
   * Sign out and take this account's campaigns, notes and progress off this
   * device, then reload. First everything is synced; if that fails (offline,
   * server error) nothing happens and 'unsynced' is returned, so the player
   * can choose: try later, or `force` and lose what didn't reach the cloud.
   */
  async signOut({ force = false }: { force?: boolean } = {}): Promise<'signedOut' | 'unsynced'> {
    if (!cloudConfig || !cloud) return 'signedOut'
    if (!force) {
      await cloud.flush().catch(() => {})
      await cloud.syncAll().catch(() => {})
      if (cloud.status().phase !== 'idle') return 'unsynced'
    }
    cloud.reset()
    await forgetPaidCampaigns()
    await signOut(cloudConfig)
    forgetDesk()
    // Through Cognito's logout (it comes straight back), so the next sign-in shows the sign-in page.
    location.assign(logoutUrl(cloudConfig))
    return 'signedOut'
  },
  /** Delete the cloud data, then the account. This device's copy stays. */
  async deleteAccount() {
    if (!cloudConfig || !cloud) return
    await cloud.deleteCloudData()
    await deleteCommerceData()
    await deleteStudioData()
    await deleteUser(cloudConfig)
    cloud.reset()
    await forgetPaidCampaigns()
  },
  syncNow: () => cloud?.syncAll(),
  /** Answer "which copy to keep?" for a campaign that differs here and in the account. */
  chooseCopy: (slotId: string, keep: 'mine' | 'theirs') => cloud?.choose(slotId, keep),
  /**
   * After a sign-in ran out: play without an account instead. The account's
   * campaigns, notes and progress come off this device (what reached the cloud
   * stays there), then the page reloads to an empty desk.
   */
  leaveSignedOut() {
    cloud?.reset()
    forgetDesk()
    clearLapsed()
    location.reload()
  },
  /** Sign in to the other kind of account (Google or email) to join the two. */
  link: () => (cloudConfig && identityApiUrl ? startLink(cloudConfig) : Promise.resolve()),
}
