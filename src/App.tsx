import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { playDiceSound, setSoundEnabled, soundEnabled } from './sound/audio'
import { diceSoundFor } from './sound/diceEvents'
import { can3d } from './ui/dice3d'
import { addDays, type ISODate } from '@questender/engine/calendar'
import { deskSpanStart, earliestDate, nextDeskDate, pickTab, startingDate, tabView, turnThrough } from '@questender/engine/desk'
import { achievementDef, newlyEarned } from '@questender/engine/achievements'
import type { ShelvedWhy } from '@questender/engine/types'
import type { Progress } from '@questender/engine/progress'
import { mergeProgress, recordAchievements, recordChest, recordVisit, syncProgress, welcomeDue } from '@questender/engine/progress'
import { keepsakesEarned, stylesUnlocked } from '@questender/engine/rewards'
import { campaign, campaignEntry, defaultStartDate, isServerReleased, loadCampaign, loadForRuns } from '@questender/engine/campaign'
import { newSeed } from '@questender/engine/rng'
import { canTakeDown, comesBackOn, deskFull, isShelved, shelfDue } from '@questender/engine/shelf'
import { canWelcomeBack, initialState, playedDates, reduce, type Action } from '@questender/engine/state'
import { importEntries } from './calendarNotes'
import { progressEvents, track, trackVisit } from './analytics'
import { requestPersistence } from './deviceStorage'
import { allPayload, importSaveText, migrateLegacySave, savedCampaignIds, savedRuns, slotIdFor } from './save'
import { localSaveStore, syncedSaveStore, type SaveStore } from './saveStore'
import { ThankYou } from './ui/ThankYou'
import { welcomeLines } from './cloud/welcome'
import { registerPaidRun } from './paidCampaigns'
import { Offline } from './cloud/net'
import { account, cloud, cloudStartupNeeded, startCloud, syncedAtStartup, takeAccountNotice, takeSignInError, takeSignInWelcome, useAccount, useConflicts } from './cloud'
import { MOVED_TO, takeCarried } from './moved'
import { useCampaignPacks } from './useCampaignPacks'
import { loadProgress, saveProgress } from './progressStore'
import { Toasts, type ToastItem } from './ui/Toasts'
import { UpdatePrompt } from './ui/UpdatePrompt'
import { MonthsNotice } from './ui/MonthsNotice'
import { avatarName, borderName } from './ui/tokenNames'
import type { ImportResult } from './ui/ImportDialog'
import { CarriedOver, ImportDialog, MovedNotice, NewCampaign, SignedOut, TwoCopies } from './ui/lazyScreens'
import { Opening } from './ui/Opening'
import { Desk, type DeskSlot } from './ui/Desk'
import { useToday } from './ui/today'
import { readTheme, writeTheme, type ThemePref } from './theme'
import './App.css'
import { readString, writeString } from './storage'
import { emptyRank, endPause, endSlotPause, goldXp, pauseSlotUntil, pauseUntil, rankStatus, recordCompletions, type RankRecord } from '@questender/engine/rank'
import { localDay, serverNow } from './rank/clock'
import { runPages } from './rank/runPages'
import { RankContext, type RankApi, type RankEvent } from './rank/RankContext'
import { RankOverlays } from './ui/rank/RankOverlays'

/** How far ahead (days) to fetch a run's next month, so it unlocks offline. */
const OFFLINE_LOOKAHEAD_DAYS = 7

const TAB_KEY = 'questender.selectedTab'

// Days-played milestones to count anonymously; must match the server's allow-list (api-types/analytics).
const MILESTONES = [3, 7, 14, 30, 60, 100] as const
const byStart = (a: DeskSlot, b: DeskSlot) => a.state.startDate.localeCompare(b.state.startDate) || a.id.localeCompare(b.id)

/**
 * Where saves live (#2, ADR 0004). Everything goes through this seam: this
 * device's storage, plus cloud sync where cloud saves are configured (it only
 * sends anything while the player is signed in).
 */
const store: SaveStore = cloud ? syncedSaveStore(cloud) : localSaveStore

/**
 * Sync again when the player comes back to the tab, at most this often (ms).
 * Each is about three API calls (Lambda invocations), only to pick up another
 * device's changes; this device's own changes are sent as they happen. Kept
 * long so switching windows doesn't call the server (owner, 2026-12-14).
 */
const FOCUS_SYNC_MS = 10 * 60_000

/** Report a failed background save without interrupting play. */
const warn = (what: string) => (e: unknown) => console.warn(`Couldn't ${what}:`, e)

async function loadAll(today: ISODate): Promise<DeskSlot[]> {
  const metas = await store.listSlots()
  const states = await Promise.all(metas.map((m) => store.loadSlot(m.slotId, today)))
  return metas
    .map((m, i) => ({ id: m.slotId, state: states[i] }))
    .filter((s): s is DeskSlot => !!s.state)
    .sort(byStart)
}

const readTab = () => readString(TAB_KEY)

/**
 * Fold the campaigns' days, achievements and token unlocks into the progress
 * record. Pure: returns the settled record plus a notice for everything newly
 * earned. `next` is the same object when there is nothing to record.
 */
function settleProgress(progress: Progress, slots: DeskSlot[], today: ISODate): { next: Progress; fresh: ToastItem[]; rank: RankEvent[] } {
  const states = slots.map((s) => s.state)
  // Avatar Rank first: newly completed pages are stamped now (server time), and
  // rank unlocks it grants (rims, tokens, looks) are folded in by syncProgress.
  const recorded = recordCompletions(progress.rank, runPages(slots), serverNow(), localDay)
  const ranked = recorded.record === progress.rank ? progress : { ...progress, rank: recorded.record }
  const synced = syncProgress(ranked, states, today)
  const earned = newlyEarned({ states, progress: synced, today })
  // Earning an achievement can unlock a token, border or look, so settle again once it's recorded.
  const next = earned.length ? syncProgress(recordAchievements(synced, earned, today), states, today) : synced
  const fresh: ToastItem[] = earned.map((id) => ({ id: `a-${id}`, title: achievementDef(id)!.name, text: achievementDef(id)!.text, label: 'Achievement earned' }))
  for (const a of next.avatars) if (!progress.avatars.some((x) => x.id === a.id)) fresh.push({ id: `t-${a.id}`, title: avatarName(a.id), text: 'A new token for your corner of the desk. Pick it in Keepsakes, from your token at the top right.', label: 'New token' })
  for (const b of next.borders) if (!progress.borders.some((x) => x.id === b.id)) fresh.push({ id: `b-${b.id}`, title: borderName(b.id), text: 'A new border for your token. Pick it in Keepsakes, from your token at the top right.', label: 'New border' })
  return { next, fresh, rank: rankEvents(recorded) }
}

/** A campaign's title, or its id when the catalog doesn't know it (yet). */
function titleOf(campaignId: string): string {
  try {
    return campaignEntry(campaignId).title
  } catch {
    return campaignId
  }
}

/** What the player is shown for newly recorded pages: XP per page, a gold seal, rank-ups. */
function rankEvents(r: ReturnType<typeof recordCompletions>): RankEvent[] {
  const out: RankEvent[] = r.pages.map((p) => ({
    id: `xp-${p.completion.slot}-${p.completion.page}`,
    kind: 'page',
    slot: p.completion.slot,
    campaignId: p.completion.campaignId,
    page: p.completion.page,
    xp: p.xp,
    multiplier: p.multiplier,
    sealed: p.completion.day !== null && p.completion.day >= p.completion.date && p.completion.day <= p.completion.end,
  }))
  if (r.gold) out.push({ id: `gold-${r.gold.day}-${r.gold.campaigns}`, kind: 'gold', day: r.gold.day, xp: goldXp(r.gold), campaigns: r.gold.campaigns })
  if (r.ranksGained.length) out.push({ id: `rank-${r.ranksGained.join('-')}`, kind: 'rankUp', ranks: r.ranksGained })
  return out
}

/**
 * Loading boundary: the campaigns on this device load their packs first (and,
 * for built packs, every month their runs have reached by today), then the
 * saves load through the store, so everything below (reducer, desk,
 * calendar) can use the engine synchronously.
 */
/** Did the address ask for the Bookshop (`/play/?bookshop`, where /store/ leads)? Read once, then taken off the address. */
let bookshopAsked: boolean | null = null
function openBookshop(): boolean {
  // Remembered, since React may call a state initializer twice.
  if (bookshopAsked !== null) return bookshopAsked
  const url = new URL(location.href)
  bookshopAsked = url.searchParams.has('bookshop')
  if (bookshopAsked) {
    url.searchParams.delete('bookshop')
    history.replaceState(history.state, '', url)
  }
  return bookshopAsked
}

export default function App() {
  // Signed in: finish a sign-in redirect and bring this device up to date first,
  // so the campaigns below load from the newest copies.
  const [cloudReady, setCloudReady] = useState(() => !cloudStartupNeeded())
  useEffect(() => {
    if (cloudReady) return
    void startCloud().finally(() => setCloudReady(true))
  }, [cloudReady])
  return cloudReady ? (
    <Loader />
  ) : (
    <>
      <UpdatePrompt />
      <Opening what="your campaigns" status={{ error: null, retry: () => {} }} />
    </>
  )
}

function Loader() {
  const [runs] = useState(savedRuns)
  const [today] = useToday()
  const [ids] = useState(savedCampaignIds)
  const packs = useCampaignPacks(ids, runs, today)
  const [loaded, setLoaded] = useState<DeskSlot[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!packs.ready || loaded) return
    let live = true
    migrateLegacySave(today)
    loadAll(today).then(
      (s) => live && setLoaded(s),
      (e) => {
        console.warn("Couldn't load saves:", e)
        if (live) setFailed(true)
      },
    )
    return () => {
      live = false
    }
  }, [packs.ready, loaded, today, attempt])
  const status = failed
    ? {
        error: 'saves',
        retry: () => {
          setFailed(false)
          setAttempt((n) => n + 1)
        },
      }
    : packs
  // Once open, stay open: later months load in the background (see Game).
  return (
    <>
      <UpdatePrompt />
      {loaded ? <Game initial={loaded} /> : <Opening what="your campaigns" status={status} />}
    </>
  )
}

function Game({ initial }: { initial: DeskSlot[] }) {
  const [today, refreshToday] = useToday()
  const [slots, setSlots] = useState<DeskSlot[]>(initial)
  const [pickedDate, setViewDate] = useState<ISODate>(() => startingDate(slots.filter((s) => !isShelved(s.state)).map((s) => s.state), today))
  // Never show a date past today (e.g. after changing the dev date), and always the first
  // day of what's showing: a Sunday that continues a weekend page shows as Sat – Sun.
  // Books (shelved runs) leave the tabs; they still count for rewards and achievements below.
  const deskSlots = useMemo(() => slots.filter((s) => !isShelved(s.state)), [slots])
  const books = useMemo(() => slots.filter((s) => isShelved(s.state)), [slots])
  const deskStates = deskSlots.map((s) => s.state)
  const viewDate = deskSpanStart(deskStates, pickedDate > today ? today : pickedDate, earliestDate(deskStates, today))
  const [selected, setSelected] = useState<string | null>(() => pickTab(slots.filter((s) => !isShelved(s.state)), viewDate, readTab()))
  // `?bookshop` (the /store/ address) opens the Bookshop straight away.
  const [screen, setScreen] = useState<'desk' | 'new'>(() => (openBookshop() ? 'new' : 'desk'))
  // The Bookshop and the desk share the header: each starts at its top.
  const shown = useRef(screen)
  useEffect(() => {
    if (shown.current !== screen) scrollTo(0, 0)
    shown.current = screen
  }, [screen])
  const [importOpen, setImportOpen] = useState(false)
  const dirty = useRef(new Set<string>())

  // Built packs arrive a month at a time (issue #95): whenever the date or the runs move on,
  // fetch any month a run can now reach. Until it lands, those pages stay locked (the engine
  // treats a page whose month isn't loaded as locked), so nothing shows or plays early.
  const runs = useMemo(() => slots.map((s) => ({ campaignId: s.state.campaignId, startDate: s.state.startDate, dayIndex: s.state.dayIndex })), [slots])
  const months = useCampaignPacks([], runs, today)
  const retryMonths = months.retry
  useEffect(() => {
    // Coming back to the tab: re-check the date (it may be a new day) and retry a failed fetch.
    const onFocus = () => {
      refreshToday()
      retryMonths()
    }
    window.addEventListener('focus', onFocus)
    // Back online after a failed download: try again straight away.
    window.addEventListener('online', retryMonths)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', retryMonths)
    }
  }, [refreshToday, retryMonths])

  // Desk-wide progress: days played, achievements, weekly chests. Local to this device.
  // Starts already synced, so what was earned before this page opened is not announced again.
  const [progress, setProgress] = useState(() => syncProgress(recordVisit(loadProgress(), today), slots.map((s) => s.state), today))
  const [toasts, setToasts] = useState<ToastItem[]>(() => {
    const e = takeSignInError()
    const n = takeAccountNotice()
    return [
      ...(e ? [{ id: 'sign-in', title: 'Not signed in', text: e, label: 'Account' }] : []),
      ...(n ? [{ id: 'account-link', title: n.title, text: n.text, label: 'Account' }] : []),
    ]
  })
  // Avatar Rank: what just happened (XP, seals, rank-ups) waits here until shown.
  const [rankEvents, setRankEvents] = useState<RankEvent[]>([])
  const [shareOpen, setShareOpen] = useState(false)
  // Just signed in on this device: confirm it once (#17).
  const [welcome, setWelcome] = useState(takeSignInWelcome)
  // The move to the game's own address (ADR 0008): the old address says so once a visit,
  // and the new one offers to import what a carry link brought.
  const [movedOpen, setMovedOpen] = useState(!!MOVED_TO)
  const [carried, setCarried] = useState(takeCarried)
  const accountView = useAccount()
  const signedIn = !!accountView.email
  // A campaign that differs here and in the account: ask which to keep ("Decide later" asks again next visit).
  const conflicts = useConflicts()
  const [askLater, setAskLater] = useState<string[]>([])
  const asking = conflicts.find((c) => !askLater.includes(c.slotId))
  // A new day (the page left open past midnight) is a new visit.
  const [visitDay, setVisitDay] = useState(today)
  if (visitDay !== today) {
    setVisitDay(today)
    setProgress((p) => recordVisit(p, today))
  }
  // After every change: fold in days played and achievements; announce what was just earned.
  const settled = settleProgress(progress, slots, today)
  if (settled.next !== progress) {
    setProgress(settled.next)
    if (settled.fresh.length) setToasts((q) => [...q, ...settled.fresh.filter((f) => !q.some((x) => x.id === f.id))])
    if (settled.rank.length) setRankEvents((q) => [...q, ...settled.rank.filter((f) => !q.some((x) => x.id === f.id))])
  }
  useEffect(() => {
    saveProgress(progress)
    cloud?.progressChanged()
  }, [progress])

  // Anonymous counts (#21): the daily visit, and days-played milestones crossed in this session.
  useEffect(() => trackVisit(), [])
  const daysPlayed = progress.days.length
  const prevDaysPlayed = useRef(daysPlayed)
  useEffect(() => {
    const before = prevDaysPlayed.current
    prevDaysPlayed.current = daysPlayed
    for (const days of MILESTONES) if (before < days && daysPlayed >= days) track({ event: 'days_played', days })
  }, [daysPlayed])

  // Cloud sync (#2): show what another device changed, without a reload.
  useEffect(() => {
    if (!cloud) return
    let live = true
    const off = cloud.onRemote(async (c) => {
      // Only a real change re-renders (and so syncs again): an equal record keeps the same object.
      if (c.progress) setProgress((p) => {
        const merged = mergeProgress(p, c.progress!)
        return JSON.stringify(merged) === JSON.stringify(p) ? p : merged
      })
      if (c.removed.length) setSlots((prev) => prev.filter((s) => !c.removed.includes(s.id)))
      if (!c.slots.length) return
      try {
        await loadForRuns(savedRuns(), today)
        const fresh = (await Promise.all(c.slots.map(async (id) => ({ id, state: await store.loadSlot(id, today) })))).filter((s): s is DeskSlot => !!s.state)
        if (!live || !fresh.length) return
        const ids = new Set(fresh.map((s) => s.id))
        setSlots((prev) => [...prev.filter((s) => !ids.has(s.id)), ...fresh].sort(byStart))
      } catch (e) {
        warn('show a campaign from another device')(e)
      }
    })
    // The start-up sync ran out of time: run again, now that the desk is listening.
    if (!syncedAtStartup()) void cloud.syncAll()
    let lastSync = Date.now()
    const onFocus = () => {
      if (Date.now() - lastSync < FOCUS_SYNC_MS) return
      lastSync = Date.now()
      void cloud?.syncAll()
    }
    window.addEventListener('focus', onFocus)
    return () => {
      live = false
      off()
      window.removeEventListener('focus', onFocus)
    }
  }, [today])
  // Offline play (issue #94): fetch each run's next month a week before it unlocks, so it opens
  // without a connection (the service worker caches whatever is fetched). Never further ahead,
  // so future months still don't reach the browser early (issue #95). Pages stay date-locked.
  useEffect(() => {
    loadForRuns(runs, addDays(today, OFFLINE_LOOKAHEAD_DAYS)).catch(() => {})
  }, [runs, today])

  // Per-campaign milestones (keepsakes and looks): announce the ones that appeared since the last list of campaigns.
  const [seenSlots, setSeenSlots] = useState(slots)
  if (seenSlots !== slots) {
    setSeenSlots(slots)
    const fresh: ToastItem[] = []
    for (const s of slots) {
      const old = seenSlots.find((o) => o.id === s.id)
      if (!old) continue
      const days = playedDates(s.state).length
      const oldDays = playedDates(old.state).length
      const title = campaign(s.state.campaignId).title
      const had = new Set(keepsakesEarned(old.state.campaignId, oldDays).map((k) => k.id))
      for (const k of keepsakesEarned(s.state.campaignId, days)) if (!had.has(k.id)) fresh.push({ id: `k-${s.id}-${k.id}`, title: k.name, text: k.text, label: `New keepsake in ${title}` })
      const looked = new Set(stylesUnlocked(old.state.campaignId, oldDays).map((x) => x.id))
      for (const x of stylesUnlocked(s.state.campaignId, days)) if (!looked.has(x.id)) fresh.push({ id: `s-${s.id}-${x.id}`, title: x.name, text: 'Use it in every campaign: Keepsakes, from your token at the top right.', label: `New look from ${title}` })
    }
    if (fresh.length) setToasts((q) => [...q, ...fresh.filter((f) => !q.some((x) => x.id === f.id))])
  }

  // Autosave whichever campaigns changed.
  useEffect(() => {
    for (const s of slots) if (dirty.current.has(s.id)) store.saveSlot(s.state).catch(warn('save a campaign'))
    dirty.current.clear()
  }, [slots])

  // Ask the browser to keep our saves (best effort; never blocks play).
  const askedPersist = useRef(false)
  useEffect(() => {
    if (slots.length === 0 || askedPersist.current) return
    askedPersist.current = true
    void requestPersistence()
  }, [slots.length])

  const select = (id: string) => {
    setSelected(id)
    writeString(TAB_KEY, id)
  }

  /** Apply a change to the campaign list, marking changed campaigns for autosave. */
  const update = useCallback((fn: (prev: DeskSlot[]) => DeskSlot[]) =>
    setSlots((prev) => {
      const next = fn(prev)
      next.forEach((s, i) => {
        if (s.state !== prev[i]?.state) dirty.current.add(s.id)
      })
      return next
    }), [])

  const [theme, setTheme] = useState<ThemePref>(readTheme)
  const changeTheme = (t: ThemePref) => {
    writeTheme(t)
    setTheme(t)
  }

  const [sound, setSound] = useState(soundEnabled)
  const toggleSound = () => {
    setSoundEnabled(!sound)
    setSound(!sound)
  }

  // Dice sounds: compare the campaign the player just acted in with how it was before.
  const acted = useRef<{ id: string; before: DeskSlot['state'] } | null>(null)
  useEffect(() => {
    const a = acted.current
    if (!a) return
    acted.current = null
    const now = slots.find((s) => s.id === a.id)?.state
    if (now) progressEvents(a.before, now).forEach(track)
    const sfx = now && now !== a.before ? diceSoundFor(a.before, now) : null
    // Dice thrown in 3D sound as they land instead (src/ui/dice3d.ts).
    if (sfx && !(sfx.onTable && can3d())) playDiceSound(sfx)
  }, [slots])

  const dispatch = useCallback(
    (id: string, a: Action) => {
      const before = slots.find((s) => s.id === id)?.state
      if (before) acted.current = { id, before }
      update((prev) => prev.map((s) => (s.id === id ? { ...s, state: reduce(s.state, a) } : s)))
    },
    [slots, update],
  )

  // Well rested: on the first page opened in a campaign after a return from 3+ days away.
  useEffect(() => {
    if (!welcomeDue(progress, today)) return
    const sel = deskSlots.find((s) => s.id === selected)
    if (sel && tabView(sel.state, viewDate).kind === 'play' && canWelcomeBack(sel.state, today)) dispatch(sel.id, { type: 'WELCOME_BACK', date: today })
  }, [slots, deskSlots, selected, viewDate, progress, today, dispatch])

  /** Put a run on the Bookshelf, with a notice. Nothing is removed: the run keeps its whole save. */
  const shelve = useCallback(
    (id: string, why: ShelvedWhy) => {
      const slot = slots.find((s) => s.id === id)
      if (!slot) return
      update((prev) => prev.map((s) => (s.id === id ? { ...s, state: reduce(s.state, { type: 'SHELVE', why, date: today }) } : s)))
      const title = campaign(slot.state.campaignId).title
      const back = comesBackOn(slot.state.campaignId)
      const text =
        why === 'seasonEnded'
          ? `${title} ${slot.state.startDate.slice(0, 4)} wasn’t completed in time and is on your Bookshelf.${back ? ` It comes back next ${back}.` : ''}`
          : why === 'finished'
            ? `${title} is finished and is on your Bookshelf. Read it there any time.`
            : `${title} is on your Bookshelf. Find it under Shelf; take it back down when there is room.`
      setToasts((q) => (q.some((x) => x.id === `shelf-${id}`) ? q : [...q, { id: `shelf-${id}`, label: 'On your Bookshelf', title, text }]))
    },
    [slots, update, today],
  )
  // Runs that have ended move to the shelf by themselves: a finished run a week after its closing card,
  // a seasonal run once its window has closed (one notice, when it happens).
  useEffect(() => {
    for (const s of slots) {
      const why = shelfDue(s.state, today)
      // oxlint-disable-next-line react/set-state-in-effect -- the date passing is the external change; each run moves once, then is no longer due
      if (why) shelve(s.id, why)
    }
  }, [slots, today, shelve])

  /** Take a book back down, if the desk has room for its kind of campaign. */
  const takeDown = (id: string) => {
    const slot = slots.find((s) => s.id === id)
    if (!slot || !canTakeDown(slot.state, today) || deskFull(slot.state.campaignId, deskStates)) return
    update((prev) => prev.map((s) => (s.id === id ? { ...s, state: reduce(s.state, { type: 'TAKE_DOWN', date: today }) } : s)))
    select(id)
  }

  const openChest = (week: string, slotId: string) => {
    const slot = slots.find((s) => s.id === slotId)
    if (!slot) return
    dispatch(slotId, { type: 'OPEN_CHEST', week })
    setProgress((p) => recordChest(p, week, slot.state.campaignId, today))
  }

  /**
   * The › arrow: move to the next date that shows something new (Saturday
   * goes straight to Monday when every campaign is on a weekend page),
   * turning the page in every campaign that completed the page ending on a
   * date passed (campaigns that lag stay where they are).
   */
  const forward = () => {
    const next = nextDeskDate(deskStates, viewDate, today)
    const turned = slots.map((s) => (isShelved(s.state) ? s : { ...s, state: turnThrough(s.state, viewDate, next) }))
    // Pages turn here, not in dispatch: count them (and any finished run) here.
    turned.forEach((s, i) => progressEvents(slots[i].state, s.state).forEach(track))
    update(() => turned)
    setViewDate(next)
    // A new page starts at its top, not wherever the last one was scrolled to.
    window.scrollTo({ top: 0, behavior: 'instant' })
    const tab = pickTab(turned.filter((s) => !isShelved(s.state)), next, selected)
    if (tab) select(tab)
  }

  /** Put campaigns on the desk (replacing any slots listed), then show the first one. */
  const addAll = (states: DeskSlot['state'][], replacing: string[] = []) => {
    const added = states.map((state) => ({ id: slotIdFor(state.campaignId, state.startDate), state }))
    if (!added.length) return
    added.forEach((s) => store.saveSlot(s.state).catch(warn('save a campaign')))
    const ids = new Set([...added.map((s) => s.id), ...replacing])
    setSlots((prev) => [...prev.filter((s) => !ids.has(s.id)), ...added].sort(byStart))
    select(added[0].id)
    setViewDate(startingDate(states, today))
    setScreen('desk')
  }

  const begin = (campaignId: string, startDate: ISODate, heroId?: string) => {
    if (deskFull(campaignId, slots.map((s) => s.state))) return
    track({ event: 'campaign_started', campaign: campaignId })
    addAll([reduce(initialState(), { type: 'NEW_GAME', heroId, seed: newSeed(), campaignId, startDate })])
  }
  // A paid campaign's run is registered with the server first (#3): it fixes the start date there.
  const start = (campaignId: string, startDate: ISODate, heroId?: string) => {
    if (!isServerReleased(campaignId)) return begin(campaignId, startDate, heroId)
    registerPaidRun(campaignId, startDate).then(
      () => begin(campaignId, startDate, heroId),
      (e: unknown) => {
        warn('start a paid campaign')(e)
        const text = e instanceof Offline ? 'You need a connection to start this campaign. Try again when you are online.' : e instanceof Error ? e.message : String(e)
        setToasts((q) => [...q.filter((x) => x.id !== 'paid-start'), { id: 'paid-start', label: 'Not started', title: campaignEntry(campaignId).title, text }])
      },
    )
  }

  /** The fresh desk's offer: load the tutorial's pack, then begin it started a week back (its heroes come on page one). */
  const playTutorial = () => loadCampaign('tutorial').then(() => start('tutorial', defaultStartDate(campaignEntry('tutorial'), today))).catch(warn('start the tutorial'))

  const onImport = async (raw: string): Promise<ImportResult> => {
    try {
      const { states, calendar, progress: incomingProgress } = await importSaveText(raw, today)
      const incoming = new Set(states.map((s) => slotIdFor(s.campaignId, s.startDate)))
      const existing = (await store.listSlots()).filter((m) => incoming.has(m.slotId))
      if (existing.length) {
        const names = existing.map((m) => `${m.campaignId} from ${m.startDate}`).join(', ')
        if (!confirm(`Replace your existing run${existing.length > 1 ? 's' : ''} (${names}) with this save?`)) return 'cancelled'
      }
      await Promise.all(existing.map((m) => store.deleteSlot(m.slotId)))
      if (calendar.length) importEntries(calendar)
      if (incomingProgress) setProgress((p) => mergeProgress(p, incomingProgress))
      addAll(
        states,
        existing.map((m) => m.slotId),
      )
      return 'done'
    } catch (e) {
      return (e as Error).message
    }
  }

  const rank = progress.rank ?? emptyRank()
  const setRank = (fn: (r: RankRecord) => RankRecord) => setProgress((p) => ({ ...p, rank: fn(p.rank ?? emptyRank()) }))
  const rankApi: RankApi = {
    record: rank,
    status: rankStatus(rank),
    today,
    events: rankEvents,
    dismiss: (id) => setRankEvents((q) => q.filter((x) => x.id !== id)),
    setGoldSealDesign: (id) => setRank((r) => ({ ...r, goldSealDesign: id })),
    setFrame: (id) => setRank((r) => ({ ...r, frame: id })),
    markWelcomed: () => setRank((r) => ({ ...r, welcomed: true })),
    pauseUntil: (until) => {
      const out = pauseUntil(rank, today, until)
      if (!out.ok) return out.reason
      setRank(() => out.record)
      return null
    },
    endPause: () => setRank((r) => endPause(r, today)),
    pauseSlot: (slot, until) => {
      const out = pauseSlotUntil(rank, slot, today, until)
      if (!out.ok) return out.reason
      setRank(() => out.record)
      return null
    },
    endSlotPause: (slot) => setRank((r) => endSlotPause(r, slot, today)),
    saveCard: (card) => setRank((r) => ({ ...r, card })),
    shareOpen,
    openShare: () => setShareOpen(true),
    closeShare: () => setShareOpen(false),
  }

  // A sign-in that ran out: that account's campaigns stay hidden until it signs in again.
  if (accountView.lapsed !== null && !signedIn) return <SignedOut email={accountView.lapsed} onSignIn={() => void account.signIn()} onLeave={account.leaveSignedOut} />

  return (
    <RankContext.Provider value={rankApi}>
      {welcome && (
        <ThankYou
          kind="sign_in"
          title="You’re signed in"
          lines={welcomeLines(welcome)}
          primary={{ label: 'Back to your desk', onClick: () => setWelcome(null) }}
          secondary={slots.length === 0 ? { label: 'Start a campaign', onClick: () => (setWelcome(null), setScreen('new')) } : undefined}
          onClose={() => setWelcome(null)}
        />
      )}
      {importOpen && <ImportDialog onImport={onImport} onClose={() => setImportOpen(false)} />}
      {asking && !welcome && (
        <TwoCopies
          key={asking.slotId}
          conflict={asking}
          title={titleOf(asking.campaignId)}
          onChoose={(keep) => account.chooseCopy(asking.slotId, keep)}
          onLater={() => setAskLater((l) => [...l, asking.slotId])}
        />
      )}
      {MOVED_TO && movedOpen && !welcome && (
        <MovedNotice
          movedTo={MOVED_TO}
          campaigns={slots.length}
          payload={() => allPayload(slots.map((s) => s.state), today)}
          signedIn={signedIn}
          onClose={() => setMovedOpen(false)}
        />
      )}
      {carried && <CarriedOver code={carried} onImport={onImport} onClose={() => setCarried(null)} />}
      <Toasts items={toasts} onDismiss={(id) => setToasts((q) => q.filter((x) => x.id !== id))} />
      <RankOverlays
        wearer={{
          token: progress.token,
          lookChoice: progress.lookChoice,
          onToken: (token) => setProgress((p) => ({ ...p, token })),
          onLook: (category, id) => setProgress((p) => ({ ...p, lookChoice: { ...p.lookChoice, [category]: id } })),
        }}
      />
      <MonthsNotice error={months.error} onRetry={retryMonths} />
      {/* The Bookshop sits under the desk's own header, in place of the desk. */}
      <Desk
          shop={
            screen === 'new' ? (
              <NewCampaign
                today={today}
                slots={slots}
                onShelve={(id) => shelve(id, 'setAside')}
                onCancel={() => setScreen('desk')}
                onStart={start}
              />
            ) : undefined
          }
          onCloseShop={() => setScreen('desk')}
          slots={deskSlots}
          books={books}
          onShelve={shelve}
          onTakeDown={takeDown}
          viewDate={viewDate}
          today={today}
          selected={selected}
          onSelect={select}
          onDate={setViewDate}
          onForward={forward}
          onDispatch={dispatch}
          onNew={() => setScreen('new')}
          onTutorial={playTutorial}
          onImport={() => setImportOpen(true)}
          theme={theme}
          onTheme={changeTheme}
          sound={sound}
          onToggleSound={toggleSound}
          onDelete={(id) => {
            store.deleteSlot(id).catch(warn('delete a campaign'))
            setSlots((prev) => prev.filter((s) => s.id !== id))
          }}
          onTodayChanged={refreshToday}
          progress={progress}
          onOpenChest={openChest}
          onToken={(token) => setProgress((p) => ({ ...p, token }))}
          onLook={(category, id) => setProgress((p) => ({ ...p, lookChoice: { ...p.lookChoice, [category]: id } }))}
        />
    </RankContext.Provider>
  )
}
