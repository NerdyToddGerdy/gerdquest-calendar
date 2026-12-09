import { useRef, useState } from 'react'
import { daysBetween, formatLong, WEEKDAY_NAMES, type ISODate } from '@questender/engine/calendar'
import { campaignTheme } from './campaignThemes'
import { Scene } from './Scene'
import { anchorWeekday, availableCatalog, campaign, defaultStartDate, seasonDaysLeft, seasonPageCount, seasonStart, seasonalEvents, startDateOptions, unlockedThrough } from '@questender/engine/campaign'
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

interface Props {
  today: ISODate
  /** Every run, on the desk or on the Bookshelf: the desk's limits count the ones on the tabs. */
  slots: DeskSlot[]
  /** Put a run on the Bookshelf (the shortcut when the desk is full). */
  onShelve: (id: string) => void
  onStart: (campaignId: string, startDate: ISODate, heroId?: string) => void
  onCancel: () => void
}

/**
 * Choose a campaign, when it begins, then a hero. Campaigns begin about a
 * week back on the weekday their first page was written for, so the warm-up
 * pages double as a tutorial and weekend pages land on real weekends.
 * Seasonal campaigns (e.g. the December advent) are offered only in their
 * month, in a highlight at the top, and always begin on the 1st.
 */
export function NewCampaign({ today, slots, onShelve, onStart, onCancel }: Props) {
  const campaigns = availableCatalog(today)
  const events = seasonalEvents(today)
  // The tutorial sits in its own section, apart from the real campaigns.
  const tutorial = campaigns.find((c) => c.tutorial)
  const yearRound = campaigns.filter((c) => !c.season && !c.tutorial)
  const [campaignId, setCampaignId] = useState(yearRound[0].id)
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
  // Choosing a card moves the details (rules, start date, hero, Begin) into view, which on a phone are far below the grid.
  const detailsRef = useRef<HTMLDivElement>(null)
  const chooseCampaign = (id: string) => {
    setCampaignId(id)
    setPicked(null)
    const el = detailsRef.current
    if (!el) return
    requestAnimationFrame(() => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
      el.focus({ preventScroll: true })
    })
  }

  return (
    <main className="title-screen">
      <button className="back-to-desk linkish" onClick={onCancel}>
        ‹ Back to desk
      </button>
      <h1>New campaign</h1>
      <p className="switch-note">
        Not sure? Pick whichever sounds fun. This isn’t a permanent choice: you can start another campaign any time with
        the <b>+ New campaign</b> button at the top of the desk, and play several side by side. Each one saves separately.
      </p>

      {events.map((c) => {
        const theme = campaignTheme(c.id)
        const left = seasonDaysLeft(c, today)
        const selected = c.id === campaignId
        return (
          <section key={c.id} className={`event-highlight ${theme?.className ?? ''} ${selected ? 'selected' : ''}`} style={theme?.style} aria-label={`${c.season!.label}: ${c.title}`}>
            {theme && (
              <div className="campaign-banner" aria-hidden="true">
                <Scene scene={theme.scene} icons={[]} found={[]} disabled onFind={() => {}} />
                <span className="campaign-ambient" />
              </div>
            )}
            <div>
              <span className="event-kicker">{c.season!.label} · starts on the 1st every year</span>
              <h2>{c.title}</h2>
              <p className="small">{blurbOf(c.blurb)}</p>
              <div className="event-actions">
                <button className="primary" aria-pressed={selected} onClick={() => chooseCampaign(c.id)}>
                  {selected ? 'Selected' : 'Play this event'}
                </button>
                <span className="muted small">
                  {seasonPageCount(c, Number(seasonStart(c as never, today).slice(0, 4)))} pages · {left === 1 ? 'last day to start' : `${left} days left to start`} · comes back every year
                </span>
              </div>
            </div>
          </section>
        )
      })}

      {tutorial && (
        <section className={`tutorial-pick ${tutorial.id === campaignId ? 'selected' : ''}`} aria-label={`Tutorial: ${tutorial.title}`}>
          <div>
            <h2>New here? Try {tutorial.title}</h2>
            <p className="small">{blurbOf(tutorial.blurb)}</p>
            <span className="muted small">{tutorial.pageCount} pages · all open at once · doesn’t use a campaign space</span>
          </div>
          <button aria-pressed={tutorial.id === campaignId} onClick={() => { setCampaignId(tutorial.id); setPicked(null) }}>
            {tutorial.id === campaignId ? 'Selected' : 'Play the tutorial'}
          </button>
        </section>
      )}

      <h2 className="picks-h">Campaigns</h2>
      <div className="campaign-picks">
        {yearRound.map((c) => {
          const theme = campaignTheme(c.id)
          return (
            <button
              key={c.id}
              className={`campaign-pick ${theme?.className ?? ''} ${c.id === campaignId ? 'selected' : ''}`}
              style={theme?.style}
              aria-pressed={c.id === campaignId}
              onClick={() => chooseCampaign(c.id)}
            >
              {theme && (
                <div className="campaign-banner" aria-hidden="true">
                  <Scene scene={theme.scene} icons={[]} found={[]} disabled onFind={() => {}} />
                  <span className="campaign-ambient" />
                  <span className="campaign-mood">{theme.mood}</span>
                </div>
              )}
              <div className="campaign-body">
                <h3>{c.title}</h3>
                {theme && (
                  <div className="campaign-tags">
                    {theme.tags.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                )}
                <p className="small">{blurbOf(c.blurb)}</p>
                <span className="muted small">
                  {c.pageCount} pages · <span title={rulesFor(c.rulesetId).summary}>{rulesFor(c.rulesetId).name} rules</span>
                  {c.chaptersPlanned && c.chaptersWritten && c.chaptersWritten < c.chaptersPlanned ? ` · chapters 1–${c.chaptersWritten} of ${c.chaptersPlanned} so far, more coming` : ''}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      <div className="campaign-details" ref={detailsRef} tabIndex={-1} aria-label={`${entry.title}: details`}>
      <section className="rules-explainer" aria-label={`${ruleset.name} rules`}>
        <h2>
          What “{ruleset.name} rules” means for {entry.title}
        </h2>
        <p>{ruleset.summary}</p>
        <ul>
          {ruleset.points.map((pt) => (
            <li key={pt}>{pt}</li>
          ))}
        </ul>
        <p className="muted small">Each page tells you what to roll and what to add, so you don’t need to learn the rules up front.</p>
      </section>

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
      </div>
    </main>
  )
}
