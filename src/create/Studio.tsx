import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CampaignStatsResponse } from '@gerdquest/api-types/analytics'
import type { DraftListResponse, DraftSummary } from '@gerdquest/api-types/studio'
import { localISO } from '@questender/engine/calendar'
import { ENEMIES } from '@questender/engine/content/enemies'
import { HEROES } from '@questender/engine/content/heroes'
import { ITEMS } from '@questender/engine/content/items'
import { completeSignIn, isSignedIn, signIn, signOut, signedInEmail, subscribeAuth, takeSignInError } from '../cloud/auth'
import { cloudConfig, commerceApiUrl, identityApiUrl, studioApiUrl } from '../cloud/config'
import { BookshopIcon, StudioLink, TopBar } from '../ui/TopBar'
import { VIEWS } from '../ui/views'
import { adminClient, analyticsApiUrl, type AdminClient } from './adminClient'
import { ApiError, SignedOut } from '../cloud/request'
import { AchievementsSection } from './AchievementsSection'
import { CampaignSection } from './CampaignSection'
import { AbilitiesSection } from './AbilitiesSection'
import { CharactersSection } from './CharactersSection'
import { FoesSection } from './FoesSection'
import { GoodsSection } from './GoodsSection'
import { CheckSection } from './CheckSection'
import { DaysSection, type DayChoices } from './DaysSection'
import { JsonSection } from './JsonSection'
import { asDraftPack, toSaved, type DraftPack } from './model'
import { CampaignTable, type CampaignTableProps } from './CampaignTable'
import { PAGE_STAGE, type StatsById } from './draftColumns'
import { studioClient, type StudioClient } from './studioClient'
import { rollTagsIn } from './tags'
import { TestersSection } from './TestersSection'

// Admins only: its people, requests and publishing load when the tab opens.
const AdminTab = lazy(() => import('./AdminTab').then((m) => ({ default: m.AdminTab })))

const SECTIONS = [
  ['campaign', 'Campaign'],
  ['characters', 'Characters'],
  ['abilities', 'Abilities'],
  ['foes', 'Foes'],
  ['goods', 'Goods'],
  ['days', 'Days'],
  ['achievements', 'Achievements'],
  ['json', 'Campaign JSON'],
  ['testers', 'Testers'],
  // Last: it's for when the campaign is done.
  ['check', 'Check and send'],
] as const
type Section = (typeof SECTIONS)[number][0]

const SAVE_DELAY_MS = 1500
const backupKey = (id: string) => `gerdquest.studio.draft.${id}`
type Loaded = Awaited<ReturnType<StudioClient['get']>>

/** This device's copy of edits not yet saved, with the revision they were made on. */
function readBackup(id: string): { revision: number; pack: Record<string, unknown> } | null {
  try {
    const raw = localStorage.getItem(backupKey(id))
    if (!raw) return null
    const x = JSON.parse(raw) as { revision?: unknown; pack?: Record<string, unknown> }
    // Older copies are the bare pack, revision unknown: always ask.
    return typeof x.revision === 'number' && x.pack ? { revision: x.revision, pack: x.pack } : { revision: -1, pack: x }
  } catch {
    return null
  }
}
function writeBackup(id: string, revision: number, p: DraftPack) {
  try {
    localStorage.setItem(backupKey(id), JSON.stringify({ revision, pack: toSaved(p) }))
  } catch {
    /* storage full or off: the server save still runs */
  }
}
function dropBackup(id: string) {
  try {
    localStorage.removeItem(backupKey(id))
  } catch {
    /* storage off */
  }
}

/** The campaign studio: sign in, pick or start a draft, edit it (saved as you go), send it for review. */
export function Studio() {
  const client = useMemo(() => (cloudConfig && studioApiUrl ? studioClient(cloudConfig, studioApiUrl) : null), [])
  const [signedIn, setSignedIn] = useState(isSignedIn())
  const [ready, setReady] = useState(!cloudConfig)
  const [error, setError] = useState<string | null>(null)
  const [list, setList] = useState<DraftListResponse | null>(null)
  const [denied, setDenied] = useState(false)
  const [open, setOpen] = useState<{ id: string; readOnly: boolean } | null>(null)
  // The Admin tab and campaign analytics (ADR 0012): admins only.
  const admin = useMemo(() => (cloudConfig ? adminClient(cloudConfig, identityApiUrl, analyticsApiUrl, commerceApiUrl) : null), [])
  const [view, setView] = useState<'workshop' | 'admin'>('workshop')
  const [days, setDays] = useState(30)
  const [stats, setStats] = useState<StatsById>(new Map())
  const [statsError, setStatsError] = useState<string | null>(null)
  const isAdmin = !!list?.reviewer
  // Monitoring's numbers: every campaign's for admins, a creator's own otherwise (ADR 0013).
  const loadStats = useMemo(() => (admin && analyticsApiUrl ? (n: number) => (isAdmin ? admin.stats(n) : admin.myStats(n)) : undefined), [admin, isAdmin])

  useEffect(() => {
    if (!isAdmin || !admin) return
    let live = true
    admin.stats(days).then(
      (r) => live && (setStats(new Map(r.campaigns.map((c) => [c.campaign, c]))), setStatsError(null)),
      (e: unknown) => live && setStatsError(`Campaign analytics didn't load: ${(e as Error).message}`),
    )
    return () => {
      live = false
    }
  }, [isAdmin, admin, days])

  useEffect(() => subscribeAuth(() => setSignedIn(isSignedIn())), [])
  useEffect(() => {
    if (!cloudConfig) return
    void completeSignIn(cloudConfig)
      .catch(() => false)
      .finally(() => {
        setError(takeSignInError())
        setSignedIn(isSignedIn())
        setReady(true)
      })
  }, [])

  const refresh = useCallback(() => {
    if (!client) return
    client.list().then(
      (r) => {
        setList(r)
        setDenied(false)
      },
      (e: unknown) => {
        if (e instanceof ApiError && (e.code === 'not_creator' || e.status === 403)) setDenied(true)
        else if (e instanceof SignedOut) setSignedIn(false)
        else setError((e as Error).message)
      },
    )
  }, [client])

  useEffect(() => {
    if (ready && signedIn) refresh()
  }, [ready, signedIn, refresh])
  // Drafts started or renamed on another device show up when this page comes back.
  useEffect(() => {
    if (!ready || !signedIn) return
    const onVisibility = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [ready, signedIn, refresh])

  const cfg = cloudConfig
  if (!ready)
    return (
      <>
        <StudioBar />
        <main className="st-page"><output>Loading…</output></main>
      </>
    )
  if (!client || !cfg)
    return (
      <Shell>
        <p>The campaign studio isn't switched on for this version of the site yet.</p>
      </Shell>
    )
  if (!signedIn)
    return (
      <Shell>
        <p>The campaign studio is where invited creators write campaigns for GerdQuest Calendar. Sign in with the account you were invited with. Writing here is covered by the <a href="../terms.html#creators">creator terms</a> and the <a href="../privacy.html#creators">privacy page</a>. You must be 13 or older.</p>
        {error && <p role="alert" className="st-error">{error}</p>}
        <button type="button" className="st-primary" onClick={() => void signIn(cfg)}>Sign in</button>
      </Shell>
    )
  // Not a creator, and nothing shared with them either. (A backend older than
  // 0.55.0 sends no `creator`: then only a creator gets this far, so missing means yes.)
  if (denied || (list && list.creator === false && list.drafts.length === 0))
    return (
      <Shell>
        <p>Creator access is invite-only, and {signedInEmail() || 'this account'} isn't on the list yet. Nothing has been shared with it to play-test either.</p>
        <p className="st-hint">If you were just invited, sign out and in again.</p>
        <button type="button" onClick={() => void signOut(cfg)}>Sign out</button>
      </Shell>
    )
  if (open)
    return (
      <Editor
        client={client}
        id={open.id}
        readOnly={open.readOnly}
        onClose={() => {
          setOpen(null)
          refresh()
        }}
      />
    )
  const openDraft = (id: string, readOnly = false) => setOpen({ id, readOnly })
  return (
    <Shell>
      {error && <p role="alert" className="st-error">{error}</p>}
      {isAdmin && admin && (
        <div className="st-row st-tabs">
          <div role="tablist" aria-label="Studio">
            <button type="button" role="tab" aria-selected={view === 'workshop'} aria-controls="st-view" onClick={() => setView('workshop')}>
              Campaigns
            </button>
            <button type="button" role="tab" aria-selected={view === 'admin'} aria-controls="st-view" onClick={() => setView('admin')}>
              Admin
            </button>
          </div>
          {view === 'admin' && (
            <label>
              Analytics over the last{' '}
              <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {[7, 30, 90, 365].map((n) => (
                  <option key={n} value={n}>
                    {n} days
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {statsError && isAdmin && <p role="alert" className="st-error">{statsError}</p>}
      <div id="st-view" role={isAdmin ? 'tabpanel' : undefined}>
        {isAdmin && admin && view === 'admin' ? (
          <Suspense fallback={<output>Loading…</output>}>
            <AdminTab admin={admin} studio={client} drafts={list?.drafts ?? []} stats={stats} days={days} me={signedInEmail()} onOpen={(id) => openDraft(id)} onRefreshDrafts={refresh} />
          </Suspense>
        ) : (
          <DraftList list={list} client={client} admin={isAdmin ? (admin ?? undefined) : undefined} loadStats={loadStats} onOpen={openDraft} onChanged={() => refresh()} />
        )}
      </div>
    </Shell>
  )
}

/**
 * The game's header, as links: the views and the Bookshop open in the game
 * (play/), and the account sits on the right.
 */
function StudioBar() {
  const cfg = cloudConfig
  const email = isSignedIn() ? signedInEmail() : null
  return (
    <TopBar
      home="../?stay"
      views={
        <>
          <div className="segmented">
            {VIEWS.map(([m, label]) => (
              <a key={m} href={`../play/?view=${m}`}>
                {label}
              </a>
            ))}
          </div>
          <a className="new-btn" href="../play/?bookshop" title="Bookshop: start a campaign">
            <BookshopIcon />
            <span className="new-label">Bookshop</span>
          </a>
          <StudioLink href="./" current />
        </>
      }
      actions={
        <>
          {email && cfg && (
            <span className="st-account">
              <span className="st-email" title={`Signed in as ${email}`}>
                Signed in as {email}
              </span>
              <button type="button" className="st-link" onClick={() => void signOut(cfg)}>
                Sign out
              </button>
            </span>
          )}
        </>
      }
    />
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StudioBar />
      <main className="st-page">
        <header className="st-top">
          <h1>Campaign studio</h1>
        </header>
        {children}
      </main>
    </>
  )
}

/** Every campaign the viewer can see, as one table (CampaignTable.tsx). */
export function DraftList({ list, client, admin, loadStats, onOpen, onChanged, initial }: { list: DraftListResponse | null; client: StudioClient; admin?: AdminClient; loadStats?: (days: number) => Promise<CampaignStatsResponse>; onOpen: (id: string, readOnly?: boolean) => void; onChanged: () => void; initial?: CampaignTableProps['initial'] }) {
  if (!list) return <output>Loading your campaigns…</output>
  return <CampaignTable list={list} client={client} admin={admin} viewer={{ admin: list.reviewer, stage: PAGE_STAGE, ...(list.promoteTo ? { promoteTo: list.promoteTo } : {}) }} loadStats={loadStats} onOpen={onOpen} onChanged={onChanged} initial={initial} />
}

function Editor({ client, id, readOnly, onClose }: { client: StudioClient; id: string; readOnly: boolean; onClose: () => void }) {
  const [today] = useState(() => localISO(new Date()))
  const [pack, setPack] = useState<DraftPack | null>(null)
  const [draft, setDraft] = useState<DraftSummary | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [section, setSection] = useState<Section>('campaign')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const revision = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef<DraftPack | null>(null)

  // Edits that haven't reached the server yet, from this device: what to do with them.
  const [conflict, setConflict] = useState<{ mine: DraftPack; why: 'unsent' | 'changed' } | null>(null)
  const dirtyRef = useRef(false)
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])

  /** Show the server's copy of the draft. */
  const apply = useCallback(
    (r: Loaded) => {
      revision.current = r.draft.revision
      const p = asDraftPack(r.pack, today)
      latest.current = p
      setPack(p)
      setDraft(r.draft)
      setProblems(r.problemList)
    },
    [today],
  )

  // The save under way, if any. It never rejects: a failed save reports its own error.
  const underway = useRef<Promise<void> | null>(null)
  const send = useCallback(async () => {
    const p = latest.current
    if (!p) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setSaving(true)
    try {
      const r = await client.save(id, revision.current, toSaved(p))
      revision.current = r.draft.revision
      setDraft(r.draft)
      setProblems(r.problemList)
      if (latest.current === p) {
        // At once, not on the next render: a page coming back may be waiting to read it.
        dirtyRef.current = false
        setDirty(false)
        dropBackup(id)
      }
      setError(null)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        // Saved on another device (or tab) since this one loaded it: show that version and let the writer choose.
        try {
          apply(await client.get(id))
          setDirty(false)
          setConflict({ mine: p, why: 'changed' })
          setError(null)
        } catch (e2) {
          setError((e2 as Error).message)
        }
      } else setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }, [client, id, apply])
  const save = useCallback(() => {
    const run = send().finally(() => {
      if (underway.current === run) underway.current = null
    })
    underway.current = run
    return run
  }, [send])

  useEffect(() => {
    void client.get(id).then(
      (r) => {
        apply(r)
        if (readOnly) return
        // Edits made on this device that never reached the server (closed or offline before the save).
        const local = readBackup(id)
        if (!local) return
        const mine = asDraftPack(local.pack, today)
        if (local.revision === r.draft.revision) {
          // Nobody saved since: send them now.
          latest.current = mine
          setPack(mine)
          setDirty(true)
          void save()
        } else setConflict({ mine, why: 'unsent' })
      },
      (e: Error) => setError(e.message),
    )
    // Only when the draft opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, id, today])

  // Another device: save before this page is put away, and pick up newer saves when it comes back.
  useEffect(() => {
    if (readOnly) return
    const edited = () => dirtyRef.current || !!timer.current
    const refresh = async () => {
      // Back before the save finished: let it, or its edits would count as unsaved and skip the check.
      await underway.current
      if (edited()) return
      try {
        const r = await client.get(id)
        if (r.draft.revision > revision.current && !edited()) apply(r)
      } catch {
        // Offline, or cut off: the next save or return tries again.
      }
    }
    const onVisibility = () => {
      if (document.visibilityState !== 'hidden') void refresh()
      else if (timer.current) void save()
    }
    const onHide = () => {
      if (timer.current) void save()
    }
    document.addEventListener('visibilitychange', onVisibility)
    addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      removeEventListener('pagehide', onHide)
    }
  }, [client, id, readOnly, save, apply])

  const change = (p: DraftPack) => {
    // Reading someone else's draft (review): look and play-test, never save.
    if (readOnly) return setPack(p)
    latest.current = p
    setPack(p)
    setDirty(true)
    writeBackup(id, revision.current, p)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void save(), SAVE_DELAY_MS)
  }

  const keepMine = () => {
    if (!conflict) return
    setConflict(null)
    // Saved on top of the version now showing, which replaces it.
    change(conflict.mine)
  }
  const keepTheirs = () => {
    setConflict(null)
    dropBackup(id)
  }

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [dirty])

  const choices: DayChoices = useMemo(() => {
    const c = pack?.content
    return {
      items: [...(c?.items ?? []), ...ITEMS].map((x) => [x.id, x.name] as const),
      heroes: [...(c?.heroes ?? []), ...HEROES].map((x) => [x.id, x.name] as const),
      enemies: [...(c?.enemies ?? []), ...ENEMIES].map((x) => [x.id, x.name] as const),
      craft: (c?.craft ?? []).map((x) => [x.id, x.name] as const),
      friends: (c?.friends ?? []).map((x) => [x.id, x.name] as const),
      abilityTags: [...new Set((c?.abilities ?? []).flatMap((a) => (a.kind === 'passive' ? a.tags : [])))],
      rollTags: rollTagsIn(pack?.pages ?? []),
    }
  }, [pack?.content, pack?.pages])

  if (!pack)
    return (
      <Shell>
        {error ? <p role="alert" className="st-error">{error}</p> : <output>Opening the draft…</output>}
        <button type="button" onClick={onClose}>Back to your campaigns</button>
      </Shell>
    )

  const status = readOnly ? 'Reading: changes here are not saved' : saving ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved'
  return (
    <>
    <StudioBar />
    <main className="st-page st-editor">
      <header className="st-top">
        <h1>{pack.title}</h1>
        <output className="st-saved">{status}</output>
        {/* Saves only edits not yet saved: a save with nothing new would still take a sent campaign back to a draft. */}
        <button type="button" onClick={() => (readOnly || (!dirty && !timer.current) ? onClose() : void save().then(onClose))}>Back to your campaigns</button>
      </header>
      {error && <p role="alert" className="st-error">{error}</p>}
      {conflict && (
        <div role="alert" className="st-conflict">
          <p>
            {conflict.why === 'changed'
              ? 'This draft was saved on another device since you opened it here. Showing that version now.'
              : "This device has changes that weren't saved before the draft was changed somewhere else. Showing the saved version now."}
          </p>
          <div className="st-row">
            <button type="button" className="primary" onClick={keepMine}>Use this device's changes</button>
            <button type="button" onClick={keepTheirs}>Keep the saved version</button>
          </div>
        </div>
      )}
      {draft?.builtIn && (
        <p className="st-hint">
          A built-in campaign. Keep every page on its date and every id, so players' saved runs keep working; "Check and send" lists anything that would break them. Players don't see changes made here yet.
        </p>
      )}
      <div className="st-body">
        <nav aria-label="Studio sections" className="st-nav">
          <ul>
            {/* Testers: for whoever may change the draft (a tester's copy has no list). */}
            {SECTIONS.filter(([k]) => k !== 'testers' || draft?.testers).map(([k, label]) => (
              <li key={k}>
                <button type="button" aria-current={section === k ? 'page' : undefined} onClick={() => setSection(k)}>
                  {label}
                  {k === 'check' && problems.length > 0 && <span className="st-badge">{problems.length}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="st-main">
          {section === 'campaign' && <CampaignSection pack={pack} onChange={change} client={client} />}
          {section === 'characters' && <CharactersSection pack={pack} onChange={change} baseHeroes={HEROES.map((h) => ({ id: h.id, name: h.name }))} client={client} />}
          {section === 'abilities' && <AbilitiesSection pack={pack} onChange={change} />}
          {section === 'foes' && <FoesSection pack={pack} onChange={change} client={client} />}
          {section === 'goods' && <GoodsSection pack={pack} onChange={change} />}
          {section === 'days' && <DaysSection pack={pack} onChange={change} choices={choices} client={client} />}
          {section === 'achievements' && <AchievementsSection pack={pack} onChange={change} />}
          {section === 'testers' && draft?.testers && <TestersSection client={client} id={id} testers={draft.testers} onChange={(testers) => setDraft((d) => (d ? { ...d, testers } : d))} />}
          {section === 'json' && <JsonSection pack={pack} onChange={change} today={today} readOnly={readOnly} problems={problems} />}
          {section === 'check' && (
            <CheckSection
              problems={problems}
              draft={draft}
              saved={!dirty && !saving}
              busy={saving}
              savedPack={toSaved(pack)}
              onSubmit={(aiArt) =>
                void client.submit(id, aiArt).then(
                  (r) => setDraft((d) => (d ? { ...d, ...r.draft } : d)),
                  (e: Error) => setError(e.message),
                )
              }
            />
          )}
        </div>
      </div>
    </main>
    </>
  )
}
