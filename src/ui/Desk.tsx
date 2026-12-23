import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from 'react'
import { MoreMenu } from './MoreMenu'
import { BookshopIcon, StudioLink, TopBar } from './TopBar'
import { signedInCreator } from '../cloud/auth'
import { VIEWS, type View } from './views'
import { formatCompactSpan } from './format'
import { formatLong, formatShort, formatSpan, parseISO, type ISODate } from '@questender/engine/calendar'
import { campaign, eventsToStart, pageTotal } from '@questender/engine/campaign'
import { canGoForward, deskSpanEnd, earliestDate, pagesOwed, prevDeskDate, startingDate, tabView, type TabView } from '@questender/engine/desk'
import { canAdvance, currentDay, type Action } from '@questender/engine/state'
import type { GameState, ShelvedWhy } from '@questender/engine/types'
import { hasClosingCard } from '@questender/engine/shelf'
import { allPayload, singlePayload } from '../save'
import { useSignedIn } from '../cloud'
import { markSeen, seenLatest } from '../appVersion'
import { shortDate, type CalView } from '@questender/engine/calview'
import type { ThemePref } from '../theme'
import { campColor, campaignBaseColor } from './colors'
import { DayView } from './DayView'
import { turnPage } from './pageTurn'
import { HeroSheet } from './HeroSheet'
import { HeroDock } from './HeroDock'
import { DEFAULT_BORDER } from '@questender/engine/tokens'
import { Log } from './Log'
import { revealTab } from './revealTab'
import { TabStrip } from './TabStrip'
import { PausedMark } from './rank/PausedMark'
// The pause form loads when a campaign's pause is opened.
const SlotPauseControls = lazy(() => import('./rank/PauseControls').then((m) => ({ default: m.SlotPauseControls })))
import { slotPauseFor } from './rank/pauseRules'
import { useRank } from '../rank/RankContext'
import { CalendarView, ClosingCard, Customize, ExportDialog, FeedbackPanel, Journal, Notes, Settings, Shelf, Tutorial, WhatsNew } from './lazyScreens'
import { BackupNotice } from './BackupNotice'
import type { Progress } from '@questender/engine/progress'
import { styleAttrs } from './styleAttrs'
import { lookCampaign, useCampaignArt } from './sceneArt'
import { TokenMenu } from './TokenMenu'
import { recordExport } from '../deviceStorage'
import { readDevOverride, writeDevOverride } from './today'

export interface DeskSlot {
  id: string
  state: GameState
}

interface Props {
  /** The runs on the desk's tabs. */
  slots: DeskSlot[]
  /** Shelved runs: books on the Bookshelf (the Shelf view). */
  books: DeskSlot[]
  onShelve: (id: string, why: ShelvedWhy) => void
  onTakeDown: (id: string) => void
  viewDate: ISODate
  today: ISODate
  selected: string | null
  onSelect: (id: string) => void
  onDate: (d: ISODate) => void
  onForward: () => void
  onDispatch: (id: string, a: Action) => void
  onNew: () => void
  /** Start the tutorial (offered on a fresh desk). */
  onTutorial: () => void
  onImport: () => void
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  sound: boolean
  onToggleSound: () => void
  onDelete: (id: string) => void
  onTodayChanged: () => void
  progress: Progress
  onOpenChest: (week: ISODate, slotId: string) => void
  onToken: (token: Progress['token']) => void
  /** Choose a look for every campaign (null: each campaign's own). */
  onLook: (category: string, id: string | null) => void
  /** The Bookshop, shown under the desk's own header in place of the desk. */
  shop?: ReactNode
  /** Leave the Bookshop (the header's Day, Calendar or Shelf). */
  onCloseShop?: () => void
}

/**
 * The view asked for in the address (`?view=calendar`, from the creator
 * page's header), once; the address drops it.
 */
let viewAsked: View | null | undefined
function initialView(): View {
  if (typeof location === 'undefined') return 'day'
  if (viewAsked === undefined) {
    const url = new URL(location.href)
    const v = url.searchParams.get('view')
    viewAsked = VIEWS.some(([m]) => m === v) ? (v as View) : null
    if (url.searchParams.has('view')) {
      url.searchParams.delete('view')
      history.replaceState(history.state, '', url)
    }
  }
  return viewAsked ?? 'day'
}

/**
 * Every running campaign on one shared date: the date (with ‹ › arrows) on
 * top, a tab per campaign beneath it, and the selected campaign's page for
 * that date below.
 */
export function Desk(p: Props) {
  // A chosen look's CSS ships with its campaign's chunk (sceneArt.ts).
  useCampaignArt(Object.values(p.progress.lookChoice ?? {}).map((id) => (id ? lookCampaign(id) : undefined)))
  const [mode, setMode] = useState<View>(initialView)
  // From the Bookshop, a view in the header leaves the shop for that view.
  const go = (m: View) => {
    setMode(m)
    if (p.shop) p.onCloseShop?.()
  }
  // A campaign started in the Bookshop opens on its first page.
  const shopping = !!p.shop
  const [wasShopping, setWasShopping] = useState(shopping)
  if (shopping !== wasShopping) {
    setWasShopping(shopping)
    if (shopping) setMode('day')
  }
  // Signed-in players' saves live in their account: no export or import.
  const signedIn = useSignedIn()
  const [calView, setCalView] = useState<CalView>('month')
  // The pop-out panels the token menu opens.
  const [panel, setPanel] = useState<'customize' | 'settings' | 'news' | 'feedback' | null>(null)
  // In an event's month (e.g. December), until this year's run is on the desk.
  const festive = eventsToStart(p.today, [...p.slots, ...p.books].map((s) => s.state))[0]
  const [news, setNews] = useState(() => !seenLatest())
  const openNews = () => {
    setPanel('news')
    markSeen()
    setNews(false)
  }
  const [exportedAt, setExportedAt] = useState(0)
  const [exporting, setExporting] = useState<{ title: string; name: string; payload: unknown } | null>(null)
  const exportAll = () => {
    setPanel(null)
    setExporting({ title: 'Export all campaigns', name: 'all', payload: allPayload(p.slots.map((s) => s.state), p.today) })
  }
  const exportOne = (state: GameState) =>
    setExporting({ title: `Export ${campaign(state.campaignId).title}`, name: `${state.campaignId}-${state.startDate}`, payload: singlePayload(state) })
  const exported = () => {
    recordExport(p.today)
    setExportedAt((n) => n + 1)
  }
  const states = p.slots.map((s) => s.state)
  const active = p.slots.find((s) => s.id === p.selected) ?? p.slots[0]
  const earliest = earliestDate(states, p.today)
  // A weekend page shows as one date range (Sat – Sun) rather than two stops.
  const spanEnd = deskSpanEnd(states, p.viewDate)
  // Nothing new until the day after the range, so › waits until then.
  const forward = canGoForward(active?.state, p.viewDate, p.today) && spanEnd < p.today
  const catchUp = startingDate(states, p.today)

  // Campaigns other than the selected one that still owe pages as of this date.
  const lagging = p.slots
    .filter((s) => s !== active)
    .map((s) => ({ title: campaign(s.state.campaignId).title, owed: pagesOwed(s.state, p.viewDate) }))
    .filter((l) => l.owed > 0)
  const laggingText = lagging.map((l) => `${l.title} is ${l.owed} ${l.owed === 1 ? 'page' : 'pages'} behind`).join('; ')
  let forwardHint = ''
  if (!forward) {
    if (spanEnd >= p.today) forwardHint = 'Tomorrow’s pages unlock at midnight.'
    else if (active) forwardHint = `Finish this page in ${campaign(active.state.campaignId).title} to move on.`
  } else if (laggingText) {
    forwardHint = `${laggingText}; you can catch up any time.`
  }

  const goForward = () => {
    turnPage()
    p.onForward()
  }

  return (
    // The desk-wide looks (paper, edge, dice) sit on the whole desk: page, tabs and calendar.
    <div className="desk" {...styleAttrs(p.progress.lookChoice)}>
      {/* The game lives in play/; ?stay keeps the start page from sending a returning player straight back. */}
      <TopBar
        home="../?stay"
        views={
          <>
            {p.slots.length + p.books.length > 0 && (
              <div className="segmented" role="tablist" aria-label="View">
                {VIEWS.map(([m, label]) => (
                  <button key={m} role="tab" aria-selected={!p.shop && mode === m} className={!p.shop && mode === m ? 'active' : ''} onClick={() => go(m)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
            <button
              // Dressed for whichever month's event is open: its own look when App.css has one, else its colours.
              className={festive ? `new-btn festive festive-${festive.id}` : 'new-btn'}
              style={festive?.theme ? ({ '--fest': festive.theme.color.light } as CSSProperties) : undefined}
              onClick={p.onNew}
              aria-current={p.shop ? 'page' : undefined}
              aria-label={festive ? `Bookshop (${festive.title} is here)` : 'Bookshop'}
              title={festive ? `Bookshop · ${festive.title} is here` : 'Bookshop: start a campaign'}
            >
              {festive && <FestiveMark id={festive.id} />}
              {/* An open book: every campaign, free and paid, starts from the Bookshop. */}
              <BookshopIcon />
              <span className="new-label">Bookshop</span>
            </button>
            {/* Creators (and editors and admins) go to the campaign studio from here. */}
            {signedInCreator() && <StudioLink />}
          </>
        }
        actions={
          <>
          <button
            className="icon-btn sound-toggle"
            aria-pressed={p.sound}
            aria-label={p.sound ? 'Dice sounds on' : 'Dice sounds off'}
            title={p.sound ? 'Dice sounds on (click to mute)' : 'Dice sounds off (click to unmute)'}
            onClick={p.onToggleSound}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
              {p.sound ? (
                <>
                  <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
                  <path d="M18 6.8a7.5 7.5 0 0 1 0 10.4" />
                </>
              ) : (
                <path d="M16 9.5l5 5M21 9.5l-5 5" />
              )}
            </svg>
          </button>
          {/* Temporary while the game is new: feedback is also in Settings. */}
          <button className="icon-btn feedback-btn" aria-label="Feedback" title="Send feedback" onClick={() => setPanel('feedback')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5.5h16v10H9l-4.5 4v-4H4z" />
              <path d="M8 9.5h8M8 12.5h5" />
            </svg>
          </button>
          <TokenMenu token={p.progress.token} news={news} onCustomize={() => setPanel('customize')} onSettings={() => setPanel('settings')} onNews={openNews} />
          </>
        }
      />

      {panel === 'customize' && (
        <Customize progress={p.progress} onToken={p.onToken} onLook={p.onLook} onClose={() => setPanel(null)} />
      )}

      {exporting && <ExportDialog {...exporting} date={p.today} onExported={exported} onClose={() => setExporting(null)} />}

      {panel === 'news' && <WhatsNew onClose={() => setPanel(null)} />}

      {panel === 'feedback' && <FeedbackPanel onClose={() => setPanel(null)} />}

      {panel === 'settings' && (
        <Settings
          theme={p.theme}
          onTheme={p.onTheme}
          sound={p.sound}
          onToggleSound={p.onToggleSound}
          campaigns={p.slots.length}
          onImport={() => {
            setPanel(null)
            p.onImport()
          }}
          onExportAll={exportAll}
          onClose={() => setPanel(null)}
        />
      )}

      {p.shop ?? (
        <>
      {p.slots.length > 0 && !signedIn && (
        <BackupNotice
          campaigns={p.slots.length}
          playedDays={states.reduce((n, s) => n + s.journal.length, 0)}
          today={p.today}
          exportedAt={exportedAt}
          onExportAll={exportAll}
        />
      )}

      {mode === 'shelf' && p.slots.length + p.books.length > 0 ? (
        <Shelf slots={p.slots} books={p.books} progress={p.progress} today={p.today} onOpenChest={p.onOpenChest} onTakeDown={p.onTakeDown} onShelve={p.onShelve} onDelete={p.onDelete} onExport={exportOne} onGo={(id, d) => {
          p.onDate(d)
          p.onSelect(id)
          setMode('day')
        }} />
      ) : p.slots.length === 0 ? (
        <main className="title-screen first-page">
          <div className="sealed-page"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a labelled non-image (glyph or composed markup) with no image source
            role="img" aria-label={`A calendar page for ${formatLong(p.today)}, not yet opened`}>
            <div className="sp-month">{new Date(`${p.today}T12:00:00`).toLocaleDateString('en-US', { month: 'long' })}</div>
            <div className="sp-day">{formatLong(p.today).split(', ')[1].split(' ')[1]}</div>
            <div className="sp-week">{formatLong(p.today).split(',')[0]}</div>
            <div className="sp-seal" aria-hidden="true">Page one is waiting</div>
          </div>
          <div>
          <h1>GerdQuest Calendar</h1>
          <p className="tagline">One page of adventure for every day on the calendar. Tear off today’s, play it, and the next stays sealed until tomorrow.</p>
          {p.books.length > 0 && (
            <p className="muted">
              Your desk is clear. Your finished and set-aside campaigns are on the <button className="linkish" onClick={() => setMode('shelf')}>Bookshelf</button>.
            </p>
          )}
          {p.books.length === 0 && (
            <>
              <p className="muted">New here? A short practice week shows you every kind of page.</p>
              <button className="primary big" onClick={p.onTutorial}>
                Play the tutorial
              </button>
            </>
          )}
          <button className={p.books.length === 0 ? 'big' : 'primary big'} onClick={p.onNew}>
            {p.books.length > 0 ? 'Start a campaign' : 'Skip to choosing a campaign'}
          </button>
          {!signedIn && (
            <button className="linkish" onClick={p.onImport}>
              or import a save code or file
            </button>
          )}
          </div>
        </main>
      ) : mode === 'calendar' ? (
        <div className="skin">
        <CalendarView
          slots={p.slots}
          viewDate={p.viewDate}
          today={p.today}
          view={calView}
          onView={setCalView}
          onPick={(d) => {
            p.onDate(d)
            setMode('day')
          }}
        />
        </div>
      ) : (
        <>
          <div className="desk-head">
          <header className="datebar">
            <button
              className="arrow"
              aria-label="Previous day"
              disabled={p.viewDate <= earliest}
              onClick={() => p.onDate(prevDeskDate(states, p.viewDate, earliest))}
            >
              ‹
            </button>
            <div className="datebar-date">
              <h2>
                {spanEnd === p.viewDate ? (
                  formatLong(p.viewDate)
                ) : (
                  <>
                    <span className="date-full">{`${formatSpan(p.viewDate, spanEnd)}, ${parseISO(spanEnd).year}`}</span>
                    <span className="date-compact" aria-hidden="true">{formatCompactSpan(p.viewDate, spanEnd, parseISO(p.today).year)}</span>
                  </>
                )}
              </h2>
              <div className="small muted">
                {p.viewDate === p.today ? 'Today' : p.viewDate < p.today ? 'Earlier day' : ''}
                {catchUp < p.viewDate && (
                  <>
                    {' · '}
                    <button className="linkish" onClick={() => p.onDate(catchUp)}>
                      Unfinished pages from {formatShort(catchUp)}
                    </button>
                  </>
                )}
                {p.viewDate < p.today && catchUp >= p.viewDate && (
                  <>
                    {' · '}
                    <button className="linkish" onClick={() => p.onDate(p.today)}>
                      Jump to today
                    </button>
                  </>
                )}
              </div>
            </div>
            <button
              className="arrow"
              aria-label="Next day"
              data-tour="next-arrow"
              disabled={!forward}
              title={forward ? 'Next day' : forwardHint}
              onClick={goForward}
            >
              ›
            </button>
          </header>

          {forwardHint && <p className="forward-hint small muted">{forwardHint}</p>}

          <TabStrip>
            {p.slots.map((s) => {
              const v = tabView(s.state, p.viewDate)
              const c = campaign(s.state.campaignId)
              return (
                <button
                  key={s.id}
                  role="tab"
                  aria-selected={s.id === active.id}
                  className={`tab ${s.id === active.id ? 'selected' : ''} ${v.kind === 'notStarted' ? 'not-started' : ''}`}
                  title={v.kind === 'notStarted' ? `${c.title} begins ${formatLong(v.begins)}` : c.title}
                  style={{ ['--camp' as string]: campColor(p.slots, s) }}
                  onClick={() => p.onSelect(s.id)}
                  ref={s.id === active.id ? revealTab : undefined}
                >
                  <PausedMark slot={s.id} />
                  <TabMark view={v} state={s.state} owed={pagesOwed(s.state, p.viewDate)} />
                  {v.kind === 'notStarted' && <span className="tab-when">starts {shortDate(v.begins)}</span>}
                  <span className="tab-title">{c.title}</span>
                  {v.kind === 'blocked' && <span className="tab-behind">{pagesOwed(s.state, p.viewDate)} behind</span>}
                  <span className="tab-hero">{s.state.hero?.name.split(' ')[0]}</span>
                </button>
              )
            })}
          </TabStrip>
          </div>

          <CampaignPanel
            key={active.id}
            slot={active}
            viewDate={p.viewDate}
            today={p.today}
            dispatch={(a) => p.onDispatch(active.id, a)}
            onDate={p.onDate}
            onDelete={() => p.onDelete(active.id)}
            onShelve={(why) => p.onShelve(active.id, why)}
            onNew={p.onNew}
            onExport={signedIn ? undefined : () => exportOne(active.state)}
            onNext={forward ? goForward : undefined}
            nextHint={forwardHint}
            border={p.progress.token.border}
          />
        </>
      )}

      {p.slots.length > 0 && mode === 'day' && !campaign(active.state.campaignId).tutorial && <Tutorial today={p.today} veteran={p.progress.days.length > 10} />}
        </>
      )}

      {import.meta.env.DEV && <DevDate today={p.today} onChanged={p.onTodayChanged} />}
    </div>
  )
}

/** Small status mark on each tab; the words live in the title and aria-label. */
function TabMark({ view, state, owed }: { view: TabView; state: GameState; owed: number }) {
  const mark = (cls: string, glyph: string, label: string) => (
    <span className={`mark ${cls}`}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a labelled non-image (glyph or composed markup) with no image source
      role="img" aria-label={label} title={label}>
      {glyph}
    </span>
  )
  if (view.kind === 'play') {
    return canAdvance(state) ? mark('done', '✓', 'Done for this day') : mark('todo', '●', 'Ready to play')
  }
  if (view.kind === 'blocked') return mark('behind', '!', `Behind by ${owed} ${owed === 1 ? 'page' : 'pages'}: catch up any time`)
  if (view.kind === 'past') return mark('done', '✓', 'Completed')
  if (view.kind === 'finished') return mark('done', '★', 'Campaign finished')
  return mark('none', '○', `Not started: begins ${formatLong(view.begins)}`)
}

interface PanelProps {
  slot: DeskSlot
  viewDate: ISODate
  today: ISODate
  dispatch: (a: Action) => void
  onDate: (d: ISODate) => void
  onDelete: () => void
  /** Put the run on the Bookshelf. */
  onShelve?: (why: ShelvedWhy) => void
  /** Open the Bookshop (the tutorial's Congratulations card leads there). */
  onNew?: () => void
  /** Absent for signed-in players (their account keeps the save). */
  onExport?: () => void
  /** Turn to the next page (undefined when › is unavailable). */
  onNext?: () => void
  /** Why › is unavailable, or a note about other campaigns. */
  nextHint?: string
  /** The player's chosen token rim, worn by the hero's token in the phone dock. */
  border?: string
}

/** One campaign's page for the viewed date, plus its hero sheet. */
export function CampaignPanel({ slot, viewDate, today, dispatch, onDate, onDelete, onShelve, onNew, onExport, onNext, nextHint, border = DEFAULT_BORDER }: PanelProps) {
  const [panel, setPanel] = useState<'page' | 'journal' | 'notes'>('page')
  const [pausing, setPausing] = useState(false)
  const rank = useRank()
  const state = slot.state
  const c = campaign(state.campaignId)
  const view = tabView(state, viewDate)

  let main
  if (panel === 'journal') {
    main = <Journal state={state} onBack={() => setPanel('page')} />
  } else if (panel === 'notes') {
    main = <Notes key={slot.id} title={c.title} text={state.notes ?? ''} onSave={(text) => dispatch({ type: 'SET_NOTES', text, date: viewDate })} />
  } else if (view.kind === 'play') {
    const day = currentDay(state)!
    main = (
      <>
        <DayView slotId={slot.id} state={state} day={day} dispatch={dispatch} today={today} onNext={onNext} nextHint={nextHint} />
        <Log entries={state.log} />
      </>
    )
  } else if (view.kind === 'past') {
    main = <PastPage state={state} page={view.page} />
  } else if (view.kind === 'blocked') {
    // Never render anything about this page — it's ahead of where the player is.
    main = (
      <article className="day notice">
        <h2>Catch up first</h2>
        <p className="narrative">This campaign is {pagesOwed(state, viewDate)} {pagesOwed(state, viewDate) === 1 ? 'page' : 'pages'} behind. You can catch up any time.</p>
        <button className="primary" onClick={() => onDate(view.catchUp)}>
          Go to {formatLong(view.catchUp)}
        </button>
      </article>
    )
  } else if (view.kind === 'notStarted') {
    main = (
      <article className="day notice">
        <h2>Not yet</h2>
        <p className="narrative">
          {c.title} begins on {formatLong(view.begins)}.
        </p>
      </article>
    )
  } else {
    const partial = !!c.chaptersWritten && !!c.chaptersPlanned && c.chaptersWritten < c.chaptersPlanned
    // The Verdant Accord's running tally from Chapter 5: marks that kept the Accord against marks that let the Wilds in.
    const late = c.id === 'verdant' ? (state.legacy ?? []).filter((m) => Number(/^va_l(\d+)_/.exec(m)?.[1] ?? 0) >= 5) : []
    const kept = late.filter((m) => m.endsWith('_win')).length
    main = partial ? (
      <article className="day notice">
        <h2>The story so far</h2>
        <p className="narrative">
          {c.title} is still being written: {c.chaptersWritten} of {c.chaptersPlanned} chapters are ready. {state.hero!.name}’s tale continues when the next chapter arrives. Look back through the Journal in the meantime.
        </p>
        {late.length > 0 && (
          <p className="muted small">
            The tally since Chapter 5: Accord kept {kept}, Wilds let in {late.length - kept}.
          </p>
        )}
      </article>
    ) : hasClosingCard(state) ? (
      <ClosingCard state={state} title={c.title} tutorial={!!c.tutorial} today={today} dispatch={dispatch} onShelve={onShelve} onNew={onNew} />
    ) : (
      <article className="day notice">
        <h2>The end of {c.title}</h2>
        <p className="narrative">{state.hero!.name}’s story in this campaign is complete. Look back through the Journal.</p>
      </article>
    )
  }

  return (
    <div className="layout skin" style={{ ['--camp' as string]: campaignBaseColor(state.campaignId) }}>
      <div className="main-col">
        <div className="panel-tools row">
          <span className="muted small">
            {state.hero!.name}: page {Math.min(state.dayIndex + 1, pageTotal(c, state.startDate))} of {pageTotal(c, state.startDate)}, begun {formatLong(state.startDate).replace(/, \d{4}$/, '')}
          </span>
          <span className="spacer" />
          {panel !== 'page' && <button onClick={() => setPanel('page')}>Back to page</button>}
          <button className={panel === 'journal' ? 'active' : ''} aria-pressed={panel === 'journal'} onClick={() => setPanel(panel === 'journal' ? 'page' : 'journal')}>
            Journal
          </button>
          <button className={panel === 'notes' ? 'active' : ''} aria-pressed={panel === 'notes'} onClick={() => setPanel(panel === 'notes' ? 'page' : 'notes')}>
            Notes{state.notes?.trim() ? ' •' : ''}
          </button>
          <MoreMenu
            items={[
              ...(onExport ? [{ label: 'Export', onSelect: onExport }] : []),
              ...(rank ? [{ label: slotPauseFor(rank, slot.id) ? 'Resume this campaign…' : 'Pause this campaign…', onSelect: () => setPausing((v) => !v) }] : []),
              ...(onShelve && !hasClosingCard(state) ? [{ label: 'Put it on the shelf', onSelect: () => onShelve(state.finished ? 'finished' : 'setAside') }] : []),
              {
                label: 'Delete',
                danger: true,
                onSelect: () => {
                  if (confirm(`Delete this ${c.title} save? This can't be undone.`)) onDelete()
                },
              },
            ]}
          />
        </div>
        {pausing && (
          <Suspense fallback={null}>
            <SlotPauseControls slot={slot.id} onDone={() => setPausing(false)} />
          </Suspense>
        )}
        {main}
      </div>
      {/* The sheet is only interactive on the page being played. */}
      <HeroDock state={state} border={border}>
        <fieldset className="sheet-wrap" disabled={view.kind !== 'play' || panel !== 'page'}>
          <HeroSheet state={state} dispatch={dispatch} />
        </fieldset>
      </HeroDock>
    </div>
  )
}

/** A completed page, read back from the journal. */
function PastPage({ state, page }: { state: GameState; page: number }) {
  const c = campaign(state.campaignId)
  const day = c.pages[page]
  const entry = state.journal.find((j) => j.page === page)
  return (
    <article className="day past">
      <header className="day-header">
        <div>
          <div className="date">Completed{entry ? ` · ${formatLong(entry.date)}` : ''}</div>
          <h2>{day.title}</h2>
        </div>
      </header>
      <p className="narrative">{day.text}</p>
      {entry && (
        <ul className="past-lines">
          {entry.lines.map((l, i) => (
            <li key={i} className={l.startsWith('  ') ? 'indent' : ''}>
              {l.trim()}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

function DevDate({ today, onChanged }: { today: ISODate; onChanged: () => void }) {
  const [value, setValue] = useState(readDevOverride() ?? today)
  return (
    <div className="dev-date">
      <span className="small muted">Dev: pretend today is</span>
      <input type="date" value={value} onChange={(e) => setValue(e.target.value)} />
      <button
        onClick={() => {
          writeDevOverride(value || null)
          onChanged()
        }}
      >
        Apply
      </button>
      <button
        onClick={() => {
          writeDevOverride(null)
          onChanged()
        }}
      >
        Use real date
      </button>
    </div>
  )
}

/** The little ornament on the New Campaign button's corner while an event is open. */
function FestiveMark({ id }: { id: string }) {
  if (id === 'santa')
    return (
      <svg className="festive-mark" viewBox="0 0 14 12" aria-hidden="true">
        <path d="M1 11 Q4 2 12 2 Q9 6 10 11 Z" fill="#c8262e" stroke="#fff" strokeWidth="0.6" />
        <rect x="0" y="9.5" width="11" height="2.5" rx="1.2" fill="#fff" />
        <circle cx="12" cy="2" r="1.8" fill="#fff" />
      </svg>
    )
  if (id === 'newyear')
    // A small gold bell: the clock tower's thirteenth.
    return (
      <svg className="festive-mark" viewBox="0 0 14 12" aria-hidden="true">
        <path d="M7 1.2c-2.6 0-3.6 2.2-3.6 4.6 0 1.6-.8 2.6-1.8 3.4h10.8c-1-.8-1.8-1.8-1.8-3.4 0-2.4-1-4.6-3.6-4.6Z" fill="#f2c94c" stroke="#7a5a12" strokeWidth="0.6" />
        <circle cx="7" cy="10.4" r="1.2" fill="#f2c94c" stroke="#7a5a12" strokeWidth="0.5" />
      </svg>
    )
  if (id === 'thaw')
    // A small red sealed envelope.
    return (
      <svg className="festive-mark" viewBox="0 0 14 12" aria-hidden="true">
        <rect x="1" y="2" width="12" height="8.5" rx="1" fill="#f4ead4" stroke="#7a2f3f" strokeWidth="0.6" />
        <path d="M1.4 2.6 L7 7 L12.6 2.6" fill="none" stroke="#7a2f3f" strokeWidth="0.6" />
        <circle cx="7" cy="7.2" r="1.5" fill="#b8323f" />
      </svg>
    )
  if (id === 'bottledwind')
    // A small diamond kite with a ribboned tail.
    return (
      <svg className="festive-mark" viewBox="0 0 14 12" aria-hidden="true">
        <path d="M8.5 0.8 L12.6 4.6 L8.5 9 L4.4 4.6 Z" fill="#f2d27a" stroke="#2f4a6a" strokeWidth="0.6" />
        <path d="M8.5 0.8 V9 M4.4 4.6 H12.6" stroke="#2f4a6a" strokeWidth="0.4" />
        <path d="M8.5 9 Q6 10 5 8.6 T1.2 10.8" fill="none" stroke="#d0503a" strokeWidth="0.7" strokeLinecap="round" />
      </svg>
    )
  return null
}
