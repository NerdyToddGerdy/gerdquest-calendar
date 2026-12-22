import { useEffect, useRef, useState } from 'react'
import { daysBetween, formatLong, WEEKDAY_NAMES, type ISODate } from '@questender/engine/calendar'
import { campaignTheme, cardTheme, type CardTheme } from './campaignThemes'
import { imageUrl } from './imageUrl'
import { Scene } from './Scene'
import { anchorWeekday, availableCatalog, campaign, comingUp, defaultStartDate, isServerReleased, listCatalog, nextSeasonOpen, seasonDaysLeft, seasonPageCount, seasonStart, seasonalEvents, startDateOptions, unlockedThrough } from '@questender/engine/campaign'
import { ability, campaignHeroes, heroDef } from '@questender/engine/content'
import { HeroPreviewButton, HeroPreviewModal } from './HeroPreview'
import { rulesFor } from '@questender/engine/ruleset'
import { slotExists, slotIdFor } from '../save'
import { deskFull, isShelved } from '@questender/engine/shelf'
import type { DeskSlot } from './Desk'
import { useCampaignPacks } from '../useCampaignPacks'
import { Opening } from './Opening'
import { Portrait } from './Portrait'
import { ConfirmHero } from './ConfirmHero'
import { HeroCard } from './HeroCard'
import { blurbOf } from './blurbOf'
import { Credits } from './Credits'
import { opensIn, rewardsLine, useListings, type ShopListing } from '../bookshop'
import { ownedCampaigns } from '../paidCampaigns'
import { isSignedIn } from '../cloud/auth'
import type { CampaignEntry } from '@questender/engine/types'

/** A season's month by name ("December"), for "starts December 1 every year". */
const seasonMonth = (m: number) => new Date(Date.UTC(2000, m - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })

interface Props {
  today: ISODate
  /** Every run, on the desk or on the Bookshelf: the desk's limits count the ones on the tabs. */
  slots: DeskSlot[]
  /** Put a run on the Bookshelf (the shortcut when the desk is full). */
  onShelve: (id: string) => void
  onStart: (campaignId: string, startDate: ISODate, heroId?: string) => void
  onCancel: () => void
  /** The campaign chosen when the Bookshop opens (tests). */
  initialId?: string
}

/** Whether this player owns a campaign: bought or given, as this device last heard. */
const isOwned = (id: string) => isServerReleased(id) && ownedCampaigns().has(id)

/** A campaign's badge in the Bookshop: free, or owned (bought or given). */
function Badge({ id }: { id: string }) {
  const owned = isOwned(id)
  return <span className={`shop-badge ${owned ? 'owned' : 'free'}`}>{owned ? 'Owned' : 'Free'}</span>
}

/** The looks and keepsakes a campaign earns by playing (never sold). */
function Earns({ entry }: { entry: Pick<CampaignEntry, 'rewards'> }) {
  const line = rewardsLine(entry.rewards)
  return line ? <span className="shop-earns small">{line}</span> : null
}

const openLabel = (d: ISODate) => `Opens ${formatLong(d).replace(/^\w+, /, '')}`

/** A padlock over a book that can't be started yet; `tip` shows on hover and focus (the button's name says it too). */
function Lock({ tip }: { tip: string }) {
  return (
    <span className="book-lock" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="28" height="28">
        <path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="currentColor" />
        <circle cx="12" cy="15.5" r="1.7" fill="#0006" />
      </svg>
      <span className="book-lock-tip">{tip}</span>
    </span>
  )
}

/**
 * Bookshop listings with no card of their own yet: paid campaigns not on sale
 * (no checkout until the payment provider is chosen), and free server
 * campaigns a signed-out player can't open.
 */
function shelfOnly(listings: ShopListing[], signedIn: boolean): { listing: ShopListing; badge: string; note?: string }[] {
  const known = new Set(listCatalog().map((e) => e.id))
  return listings
    .filter((l) => !known.has(l.entry.id))
    .flatMap((l) => {
      if (!l.free) return [{ listing: l, badge: 'Coming soon' }]
      return signedIn ? [] : [{ listing: l, badge: 'Free', note: 'sign in to play' }]
    })
}

/**
 * The Bookshop (#3): every campaign, free and paid, on shelves by kind (this
 * season, campaigns, coming up). Choose a campaign, when it begins, then a hero. Campaigns begin about a
 * week back on the weekday their first page was written for, so the warm-up
 * pages double as a tutorial and weekend pages land on real weekends.
 * Seasonal campaigns (e.g. the December advent) are offered only in their
 * month, in a highlight at the top, and always begin on the 1st.
 */

type Later = { entry: Pick<CampaignEntry, 'id' | 'title' | 'blurb' | 'credits' | 'pageCount' | 'rulesetId' | 'rewards' | 'theme'>; badge: string; note?: string }

type Cover = NonNullable<ShopListing['cover']>

/** A card's banner: the campaign's cover picture when it has one on the image host, else its drawn scene. */
function Banner({ scene, cover }: { scene: CardTheme['scene']; cover?: Cover }) {
  const src = cover ? imageUrl(cover.key) : null
  return src ? <img className="campaign-cover" src={src} alt="" loading="lazy" decoding="async" /> : <Scene scene={scene} icons={[]} found={[]} disabled onFind={() => {}} />
}

/** A campaign as a book standing on the shelf: its cover art, title and badge. The details are on the counter. */
/** `later`: can't be started here yet, said in the book's name. `locked`: and it isn't open yet, so a lock covers it, `later` as its tip. */
function Book({ entry, badge, selected, later, locked, cover, onClick }: { entry: Pick<CampaignEntry, 'id' | 'title' | 'theme'>; badge: React.ReactNode; selected: boolean; later?: string; locked?: boolean; cover?: Cover; onClick: () => void }) {
  const theme = later !== undefined ? cardTheme((entry as { theme?: CampaignEntry['theme'] }).theme) : campaignTheme(entry.id)
  // An owned book wears a sash across its corner instead of the small badge.
  const owned = later === undefined && isOwned(entry.id)
  return (
    <button
      className={`campaign-pick book ${later !== undefined ? 'shelf-only' : ''} ${owned ? 'owned' : ''} ${theme?.className ?? ''} ${selected ? 'selected' : ''}`}
      style={theme?.style}
      aria-pressed={selected}
      aria-label={later !== undefined ? `${entry.title}: ${later}` : undefined}
      onClick={onClick}
    >
      {theme && (
        <span className="campaign-banner" aria-hidden="true">
          <Banner scene={theme.scene} cover={cover} />
        </span>
      )}
      {locked && later && <Lock tip={later} />}
      {owned && <span className="book-ribbon">Owned</span>}
      <span className="cover-title">
        <h3>{entry.title}</h3>
        {!owned && badge}
      </span>
    </button>
  )
}

/** What the counter says about a campaign: its cover, mood, blurb, size, rules and what it earns. */
function About({ entry, badge, note, cover }: { entry: Pick<CampaignEntry, 'id' | 'title' | 'blurb' | 'credits' | 'pageCount' | 'rulesetId' | 'rewards' | 'theme' | 'chaptersPlanned' | 'chaptersWritten'>; badge: React.ReactNode; note?: string; cover?: Cover }) {
  const theme = campaignTheme(entry.id) ?? cardTheme(entry.theme)
  return (
    <div className={`shop-about ${theme?.className ?? ''}`} style={theme?.style}>
      {theme && (
        <div className="campaign-banner" aria-hidden="true">
          <Banner scene={theme.scene} cover={cover} />
          <span className="campaign-ambient" />
          <span className="campaign-mood">{theme.mood}</span>
        </div>
      )}
      <h2>{entry.title}</h2>
      <Credits credits={entry.credits} />
      {badge}
      {theme && 'tags' in theme && (
        <div className="campaign-tags">
          {theme.tags.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      )}
      <p>{blurbOf(entry.blurb)}</p>
      <span className="muted small">
        {entry.pageCount} pages · <span title={rulesFor(entry.rulesetId).summary}>{rulesFor(entry.rulesetId).name} rules</span>
        {entry.chaptersPlanned && entry.chaptersWritten && entry.chaptersWritten < entry.chaptersPlanned ? ` · chapters 1–${entry.chaptersWritten} of ${entry.chaptersPlanned} so far, more coming` : ''}
        {note ? ` · ${note}` : ''}
      </span>
      <Earns entry={entry} />
    </div>
  )
}

export function NewCampaign({ today, slots, onShelve, onStart, onCancel, initialId }: Props) {
  const campaigns = availableCatalog(today)
  const events = seasonalEvents(today)
  // The tutorial sits in its own section, apart from the real campaigns.
  const tutorial = campaigns.find((c) => c.tutorial)
  const yearRound = campaigns.filter((c) => !c.season && !c.tutorial)
  const [campaignId, setCampaignId] = useState(initialId && campaigns.some((c) => c.id === initialId) ? initialId : yearRound[0].id)
  // A book that can't be started yet (coming up, coming soon): shown on the counter, with no setup.
  const [laterId, setLaterId] = useState<string | null>(null)
  const entry = campaigns.find((c) => c.id === campaignId)!
  const packs = useCampaignPacks([campaignId])
  // The pages (and heroes) arrive with the pack; everything below the cards waits for it.
  const camp = packs.ready ? campaign(campaignId) : null
  const options = startDateOptions(entry, today)
  const [picked, setPicked] = useState<ISODate | null>(null)
  const startDate = picked && options.includes(picked) ? picked : defaultStartDate(entry, today)
  const exists = slotExists(campaignId, startDate)
  const onShelf = exists && slots.find((s) => s.id === slotIdFor(campaignId, startDate) && isShelved(s.state)) !== undefined
  const full = deskFull(campaignId, slots.map((s) => s.state))
  // Either the run is already there, or the desk has no room for this kind of campaign.
  const taken = exists || !!full
  const [previewId, setPreviewId] = useState<string | null>(null)
  // The hero awaiting an "are you sure?"; null for the fixed start hero is handled by `confirming`.
  const [confirming, setConfirming] = useState<{ heroId?: string } | null>(null)
  const ruleset = rulesFor(entry.rulesetId)
  const later = comingUp(today)
  const listings = useListings()
  // Each listed campaign's cover picture, by id, for every card it appears on.
  const covers = new Map(listings.flatMap((l) => (l.cover ? [[l.entry.id, l.cover] as const] : [])))
  const extra = shelfOnly(listings, isSignedIn())
  // Choosing a card moves the details (rules, start date, hero, Begin) into view, which on a phone are far below the grid.
  const detailsRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLButtonElement>(null)
  const scrollTo = (el: HTMLElement | null) => {
    if (!el) return
    requestAnimationFrame(() => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
      el.focus({ preventScroll: true })
    })
  }
  // While the setup is out of sight, a bar along the bottom keeps the choice in view and leads to it.
  const [setupInView, setSetupInView] = useState(true)
  // On a wide screen the counter is always beside the shelves; on a phone, choosing scrolls down to it.
  const chooseCampaign = (id: string) => {
    setCampaignId(id)
    setLaterId(null)
    setPicked(null)
    if (!setupInView) scrollTo(detailsRef.current)
  }
  const chooseLater = (id: string) => {
    setLaterId(id)
    if (!setupInView) scrollTo(detailsRef.current)
  }
  useEffect(() => {
    const el = detailsRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setSetupInView(e.isIntersecting || e.boundingClientRect.top < 0))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const laterBooks: Later[] = [
    ...extra.map(({ listing, badge, note }) => ({ entry: listing.entry, badge, note })),
    ...later.map((c) => ({ entry: c, badge: openLabel(nextSeasonOpen(c, today)!), note: `${c.season!.label}, every year` })),
  ]
  const shown = laterBooks.find((b) => b.entry.id === laterId)

  return (
    <main className="title-screen bookshop">
      <header className="shop-head">
        <button ref={topRef} className="back-to-desk linkish" onClick={onCancel}>
          ‹ Back to desk
        </button>
        <h1>Bookshop</h1>
        <p className="switch-note">
          Pick whichever sounds fun. You can come back for another any time and play several side by side; each saves
          separately. Looks and keepsakes are earned by playing, never sold.
        </p>
      </header>

      <div className="shop-floor">
        <div className="shop-shelves">
          {tutorial && (
            <section className={`tutorial-pick ${tutorial.id === campaignId && !shown ? 'selected' : ''}`} aria-label={`Tutorial: ${tutorial.title}`}>
              <div>
                <h2>New here? Try {tutorial.title}</h2>
                <span className="muted small">{tutorial.pageCount} pages · all open at once · doesn’t use a campaign space</span>
              </div>
              <button aria-pressed={tutorial.id === campaignId} onClick={() => chooseCampaign(tutorial.id)}>
                {tutorial.id === campaignId ? 'Selected' : 'Play the tutorial'}
              </button>
            </section>
          )}

          {events.length > 0 && <h2 className="picks-h">This season</h2>}
          {events.map((c) => {
            const theme = campaignTheme(c.id)
            const left = seasonDaysLeft(c, today)
            const selected = c.id === campaignId && !shown
            // Face out on a stand, with a card beside it: the month's event.
            return (
              <section key={c.id} className={`event-highlight ${theme?.className ?? ''} ${selected ? 'selected' : ''}`} style={theme?.style} aria-label={`${c.season!.label}: ${c.title}`}>
                <Book entry={c} badge={<Badge id={c.id} />} selected={selected} cover={covers.get(c.id)} onClick={() => chooseCampaign(c.id)} />
                <div className="shelf-talker">
                  <span className="event-kicker">{c.season!.label} · starts {seasonMonth(c.season!.month)} 1 every year</span>
                  <span className="muted small">
                    {seasonPageCount(c, Number(seasonStart(c as never, today).slice(0, 4)))} pages · {left === 1 ? 'last day to start' : `${left} days left to start`} · comes back every year
                  </span>
                  <button className="primary" aria-pressed={selected} onClick={() => chooseCampaign(c.id)}>
                    {selected ? 'Selected' : 'Play this event'}
                  </button>
                </div>
              </section>
            )
          })}

          <h2 className="picks-h">Campaigns</h2>
          <div className="campaign-picks shop-shelf">
            {yearRound.map((c) => (
              <Book key={c.id} entry={c} badge={<Badge id={c.id} />} selected={c.id === campaignId && !shown} cover={covers.get(c.id)} onClick={() => chooseCampaign(c.id)} />
            ))}
            {extra.map(({ listing, badge }) => (
              <Book key={listing.entry.id} entry={listing.entry} badge={<span className="shop-badge later">{badge}</span>} later={badge} locked={badge === 'Coming soon'} selected={laterId === listing.entry.id} cover={listing.cover} onClick={() => chooseLater(listing.entry.id)} />
            ))}
          </div>

          {later.length > 0 && (
            <>
              <h2 className="picks-h">Coming up</h2>
              <div className="campaign-picks shop-shelf">
                {later.map((c) => {
                  // The date is on the counter; the book shows a lock and how many days are left.
                  const opens = opensIn(today, nextSeasonOpen(c, today)!)
                  return <Book key={c.id} entry={c} badge={<span className="shop-badge later">Coming soon</span>} later={opens} locked selected={laterId === c.id} cover={covers.get(c.id)} onClick={() => chooseLater(c.id)} />
                })}
              </div>
            </>
          )}
        </div>

        {/* The counter: the book you picked, and how to start it. */}
        <aside className="campaign-details shop-start" ref={detailsRef} tabIndex={-1} aria-label={`${shown ? shown.entry.title : entry.title}: details`}>
          <button className="linkish small shop-back" onClick={() => topRef.current && scrollTo(topRef.current)}>
            Back to the shelves
          </button>
          {shown ? (
            <>
              <About entry={shown.entry} badge={<span className="shop-badge later">{shown.badge}</span>} note={shown.note} cover={covers.get(shown.entry.id)} />
              <p className="muted">{shown.badge === 'Coming soon' ? 'Not on sale yet. It will be here when it is.' : shown.note === 'sign in to play' ? 'Sign in to play it: it lives on the server.' : `${shown.badge}. Come back then.`}</p>
            </>
          ) : (
            <>
              <About entry={entry} badge={<Badge id={entry.id} />} cover={covers.get(entry.id)} />
              <h2 className="setup-h">Start {entry.title}</h2>
              {camp ? (
                <>
              <fieldset className="start-picks" aria-invalid={taken ? true : undefined} aria-describedby={taken ? 'start-taken-error' : undefined}>
                <legend>
                  When does your story begin?{' '}
                  <span className="muted small">
                    {entry.season ? '(always on the 1st: one door a day)' : entry.tutorial ? '(a week ago: every page is open)' : `(always a ${WEEKDAY_NAMES[anchorWeekday(entry)]}, like page one)`}
                  </span>
                </legend>
                {options.map((d) => {
                  const warmup = unlockedThrough(camp, d, today) + 1
                  const ago = daysBetween(d, today)
                  return (
                    <label key={d} htmlFor={`start-${d}`} className={`start-pick ${d === startDate ? 'selected' : ''}`}>
                      <input id={`start-${d}`} type="radio" name="start" checked={d === startDate} onChange={() => setPicked(d)} />
                      <span>
                        <b>{formatLong(d)}</b>
                        <span className="muted small">
                          {' '}
                          · {ago === 0 ? 'today' : `${ago} days ago`} · {warmup} page{warmup === 1 ? '' : 's'} {entry.season ? 'open already' : 'to warm up with'}
                          {!entry.season && d === defaultStartDate(entry, today) ? ' · recommended' : ''}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </fieldset>
              {taken && (
                <div id="start-taken-error" className="field-error" role="alert">
                  {exists ? (
                    <p>
                      {entry.season
                        ? `You already have this year’s ${camp.title} ${onShelf ? 'on your Bookshelf' : 'on your desk'}. It comes back next year.`
                        : `You already have ${camp.title} starting on that date${onShelf ? ', on your Bookshelf' : ''}. Pick another start date, or delete that run first.`}
                    </p>
                  ) : (
                    full && (
                      <>
                        <p>{full.message}</p>
                        <ul>
                          {full.candidates.map((d) => (
                            <li key={slotIdFor(d.campaignId, d.startDate)}>
                              <button onClick={() => onShelve(slotIdFor(d.campaignId, d.startDate))}>
                                Put {campaign(d.campaignId).title} ({d.hero?.name.split(' ')[0]}) on the Bookshelf
                              </button>
                            </li>
                          ))}
                        </ul>
                      </>
                    )
                  )}
                </div>
              )}

              {camp.startHero ? (
                <div className="prologue-start">
                  {/* A start hero who is also on the roster is a hero-trial week, not a separate prologue character. */}
                  {camp.tutorial ? (
                    <>
                      <h2>A practice week</h2>
                      <p>Page one lets you choose your hero.</p>
                    </>
                  ) : (
                    <>
                      <h2>{camp.heroIds?.includes(camp.startHero) ? 'Your first hero' : 'Prologue'}</h2>
                      <Portrait id={camp.startHero} name={heroDef(camp.startHero).name} className="pick-portrait" />
                      <p>
                        This campaign opens with <b>{heroDef(camp.startHero).name}</b>, {heroDef(camp.startHero).title}.{' '}
                        {camp.heroIds?.includes(camp.startHero)
                          ? 'Each week hands the story to a different hero; after the last one, you choose who carries on.'
                          : "You'll meet the other heroes as the story goes on."}
                      </p>
                      <HeroPreviewButton heroId={camp.startHero} label={`Preview ${heroDef(camp.startHero).name.split(' ')[0]}`} />{' '}
                    </>
                  )}
                  <button className="primary big" disabled={taken} aria-describedby={taken ? 'start-taken-error' : undefined} onClick={() => setConfirming({})}>
                    Begin
                  </button>
                </div>
              ) : (
              <>
              <h2>Choose your hero</h2>
              <div className="hero-picks">
                {campaignHeroes(camp).map((h) => (
                  <HeroCard key={h.id} hero={h} className="hero-pick" portraitClass="pick-portrait">
                    <ul className="small">
                      {h.abilities.map((id) => (
                        <li key={id}>
                          <b>{ability(id).name}</b> — {ability(id).text}
                        </li>
                      ))}
                    </ul>
                    <div className="hero-pick-actions">
                      <button className="primary" disabled={taken} aria-describedby={taken ? 'start-taken-error' : undefined} onClick={() => setConfirming({ heroId: h.id })}>
                        Choose {h.name.split(' ')[0]}
                      </button>
                      <button onClick={() => setPreviewId(h.id)}>Preview</button>
                    </div>
                  </HeroCard>
                ))}
              </div>
              {previewId && (
                <HeroPreviewModal
                  heroId={previewId}
                  onClose={() => setPreviewId(null)}
                  chooseDisabled={taken}
                  onChoose={() => setConfirming({ heroId: previewId })}
                />
              )}
              </>
              )}
                </>
              ) : (
                <Opening what={entry.title} status={packs} />
              )}
              <details className="rules-explainer">
                <summary>
                  What “{ruleset.name} rules” means for {entry.title}
                </summary>
                <p>{ruleset.summary}</p>
                <ul>
                  {ruleset.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
                <p className="muted small">Each page tells you what to roll and what to add, so you don’t need to learn the rules up front.</p>
              </details>

              {confirming && camp && (
                <ConfirmHero
                  heroId={confirming.heroId ?? camp.startHero!}
                  campaign={confirming.heroId ? undefined : camp}
                  // A fixed start hero is not a choice, so only a picked hero is counted.
                  count={confirming.heroId ? { campaign: campaignId, how: 'start' } : undefined}
                  onCancel={() => setConfirming(null)}
                  onConfirm={() => onStart(campaignId, startDate, confirming.heroId)}
                />
              )}
            </>
          )}
        </aside>
      </div>
      {!setupInView && (
        <div className="setup-bar">
          <span>
            <b>{shown ? shown.entry.title : entry.title}</b>
            <span className="muted small"> is selected</span>
          </span>
          <button className="primary" onClick={() => scrollTo(detailsRef.current)}>
            {shown ? 'See details' : 'Pick a start date and hero'}
          </button>
        </div>
      )}
    </main>
  )
}
