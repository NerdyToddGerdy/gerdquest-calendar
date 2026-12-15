import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DraftListResponse, DraftSummary } from '@gerdquest/api-types/studio'
import { localISO } from '@questender/engine/calendar'
import { ENEMIES } from '@questender/engine/content/enemies'
import { HEROES } from '@questender/engine/content/heroes'
import { ITEMS } from '@questender/engine/content/items'
import { completeSignIn, isSignedIn, signIn, signOut, signedInEmail, subscribeAuth, takeSignInError } from '../cloud/auth'
import { cloudConfig, commerceApiUrl, identityApiUrl, studioApiUrl } from '../cloud/config'
import { Published } from './Published'
import { adminClient, analyticsApiUrl, type AdminClient } from './adminClient'
import { AdminTab } from './AdminTab'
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
import { DraftTable } from './DraftTable'
import { COLUMNS, statsColumns, type DraftColumn, type StatsById } from './draftColumns'
import { Review } from './Review'
import { studioClient, type StudioClient } from './studioClient'
import { rollTagsIn } from './tags'
import { TestersSection } from './TestersSection'

const SECTIONS = [
  ['campaign', 'Campaign'],
  ['characters', 'Characters'],
  ['abilities', 'Abilities'],
  ['foes', 'Foes'],
  ['goods', 'Goods'],
  ['days', 'Days'],
  ['achievements', 'Achievements'],
  ['check', 'Check and send'],
  ['json', 'Campaign JSON'],
  ['testers', 'Testers'],
] as const
type Section = (typeof SECTIONS)[number][0]

const SAVE_DELAY_MS = 1500
const backupKey = (id: string) => `gerdquest.studio.draft.${id}`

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

  const cfg = cloudConfig
  if (!ready) return <main className="st-page"><output>Loading…</output></main>
  if (!client || !cfg)
    return (
      <Shell>
        <p>The campaign studio isn't switched on for this version of the site yet.</p>
      </Shell>
    )
  if (!signedIn)
    return (
      <Shell>
        <p>The campaign studio is where invited creators write campaigns for GerdQuest Calendar. Sign in with the account you were invited with. Writing here is covered by the <a href="../terms.html#creators">creator terms</a> and the <a href="../privacy.html#creators">privacy page</a>.</p>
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
        </div>
      )}
      {statsError && isAdmin && <p role="alert" className="st-error">{statsError}</p>}
      <div id="st-view" role={isAdmin ? 'tabpanel' : undefined}>
        {isAdmin && admin && view === 'admin' ? (
          <AdminTab admin={admin} drafts={list?.drafts ?? []} stats={stats} days={days} me={signedInEmail()} onOpen={(id) => openDraft(id)} onRefreshDrafts={refresh} />
        ) : (
          <DraftList list={list} client={client} admin={isAdmin ? (admin ?? undefined) : undefined} onOpen={openDraft} onChanged={() => refresh()} stats={isAdmin ? stats : undefined} />
        )}
      </div>
      <p className="st-hint">
        Signed in as {signedInEmail()}. <button type="button" className="st-link" onClick={() => void signOut(cfg)}>Sign out</button>
      </p>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="st-page">
      <header className="st-top">
        <h1>Campaign studio</h1>
        <a href="../play/">Back to the game</a>
      </header>
      {children}
    </main>
  )
}

export function DraftList({ list, client, admin, onOpen, onChanged, stats }: { list: DraftListResponse | null; client: StudioClient; admin?: AdminClient; onOpen: (id: string, readOnly?: boolean) => void; onChanged: () => void; stats?: StatsById }) {
  const [title, setTitle] = useState('')
  // Bumped after a publish, so the Published table reads the catalog again.
  const [published, setPublished] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!list) return <output>Loading your drafts…</output>
  const shared = list.drafts.filter((d) => d.shared)
  const mine = list.drafts.filter((d) => !d.shared && !d.builtIn && d.mine !== false)
  // Someone else's draft (or a live campaign) is up for review once it's sent.
  const toReview = list.drafts.filter((d) => !d.shared && d.mine === false && d.status !== 'draft')
  // Admins see every creator's drafts, and may open and change them.
  const others = list.drafts.filter((d) => !d.shared && !d.builtIn && d.mine === false && d.status === 'draft')
  const builtIn = list.drafts.filter((d) => !d.shared && d.builtIn)
  const open = COLUMNS.title((id) => onOpen(id))
  const note: DraftColumn = { key: 'note', label: 'Review note', sort: (d) => (d.note ? 1 : 0), cell: (d) => (d.note ? 'Has a note' : '—') }
  // Admins see each campaign's analytics beside it (ADR 0012).
  const counted = stats ? statsColumns(stats) : []

  async function create() {
    setBusy(true)
    try {
      const r = await client.create(title.trim())
      onOpen(r.draft.id)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {list.creator !== false && (
      <section>
        <h2>Your campaigns</h2>
        {mine.length === 0 ? <p>No drafts yet.</p> : <DraftTable label="Your campaigns" drafts={mine} columns={[open, COLUMNS.status, COLUMNS.problems, note, ...counted, COLUMNS.updated]} />}
        <form
          className="st-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (title.trim()) void create()
          }}
        >
          <label>
            New campaign title <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
          </label>
          <button type="submit" disabled={busy || !title.trim()}>Start a campaign</button>
        </form>
        {error && <p role="alert" className="st-error">{error}</p>}
      </section>
      )}
      {builtIn.length > 0 && (
        <section>
          <h2>Built-in campaigns</h2>
          <p className="st-hint">The game's own campaigns, for live editors and admins to edit. Changes are checked so players' saved runs keep working: keep every page on its date and every id, and add new pages at the end. Players don't see changes made here yet.</p>
          <DraftTable label="Built-in campaigns" initial="title" drafts={builtIn} columns={[open, COLUMNS.status, COLUMNS.edits, COLUMNS.problems, ...counted, COLUMNS.updated]} />
        </section>
      )}
      {others.length > 0 && (
        <section>
          <h2>Other creators' drafts</h2>
          <p className="st-hint">As an admin you can open and change any creator's draft. They'll see your changes the next time they open it.</p>
          <DraftTable label="Other creators' drafts" drafts={others} columns={[open, COLUMNS.owner, COLUMNS.status, COLUMNS.problems, ...counted, COLUMNS.updated]} />
        </section>
      )}
      {shared.length > 0 && (
        <section>
          <h2>Shared with you</h2>
          <p className="st-hint">Campaigns their creators asked you to try before they're published. You can read them and play them in the play-test (under "Check and send"), but not change them.</p>
          <DraftTable label="Shared with you" drafts={shared} columns={[COLUMNS.title((id) => onOpen(id, true)), COLUMNS.updated]} />
        </section>
      )}
      {list.reviewer && <Review drafts={toReview} client={client} admin={admin} onChanged={onChanged} onPublished={() => setPublished((n) => n + 1)} onRead={(id) => onOpen(id, true)} />}
      {list.reviewer && admin && <Published admin={admin} version={published} />}
    </>
  )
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

  useEffect(() => {
    void client.get(id).then(
      (r) => {
        revision.current = r.draft.revision
        const p = asDraftPack(r.pack, today)
        latest.current = p
        setPack(p)
        setDraft(r.draft)
        setProblems(r.problemList)
      },
      (e: Error) => setError(e.message),
    )
  }, [client, id, today])

  const save = useCallback(async () => {
    const p = latest.current
    if (!p) return
    setSaving(true)
    try {
      const r = await client.save(id, revision.current, toSaved(p))
      revision.current = r.draft.revision
      setDraft(r.draft)
      setProblems(r.problemList)
      if (latest.current === p) setDirty(false)
      localStorage.removeItem(backupKey(id))
      setError(null)
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 ? 'This draft was saved somewhere else (another tab?). Reload to get that version; your changes here are kept in this browser.' : (e as Error).message)
    } finally {
      setSaving(false)
    }
  }, [client, id])

  const change = (p: DraftPack) => {
    // Reading someone else's draft (review): look and play-test, never save.
    if (readOnly) return setPack(p)
    latest.current = p
    setPack(p)
    setDirty(true)
    try {
      localStorage.setItem(backupKey(id), JSON.stringify(toSaved(p)))
    } catch {
      /* storage full or off: the server save still runs */
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void save(), SAVE_DELAY_MS)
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
    <main className="st-page st-editor">
      <header className="st-top">
        <h1>{pack.title}</h1>
        <output className="st-saved">{status}</output>
        <button type="button" onClick={() => (readOnly ? onClose() : void save().then(onClose))}>Back to your campaigns</button>
      </header>
      {error && <p role="alert" className="st-error">{error}</p>}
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
          {section === 'campaign' && <CampaignSection pack={pack} onChange={change} />}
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
  )
}
