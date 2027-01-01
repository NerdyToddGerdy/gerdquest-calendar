import { useEffect, useRef, useState } from 'react'
import { prepareDice } from './dice3d'
import { legacyLabel } from './legacyLabel'
import { WEEKDAY_NAMES, daysBetween, formatShort, parseISO, weekday } from '@questender/engine/calendar'
import type { ISODate } from '@questender/engine/calendar'
import { campaign, campaignEntry, isLotteryPage, pageDate, pageEndDate } from '@questender/engine/campaign'
import { enemyHealth, startCombat } from '@questender/engine/combat'
import { dayLabel, enemy } from '@questender/engine/content'
import { rules } from '@questender/engine/ruleset'
import { nextPageLockedUntil } from '@questender/engine/status'
import { canAdvance, imageFor, maxRounds, meetsRequirement, openingFor, optionShown, recapFor, stepAvailable, stepLocked, stepsDone, type Action } from '@questender/engine/state'
import { TRAIT_NAMES } from '@questender/engine/types'
import { checkFormula } from '@questender/engine/checks'
import type { Day, GameState, Option } from '@questender/engine/types'
import { HeroPreviewButton } from './HeroPreview'
import { ConfirmHero } from './ConfirmHero'
import { BandScale } from './BandScale'
import { RollPanel } from './RollPanel'
import { Scene } from './Scene'
import { mapPlaces } from './mapPlaces'
import { isBoss } from './portraits/uploaded'
import { Shop } from './Shop'
import { DockView } from './DockView'
import { DogfightView } from './DogfightView'
import { FightResult } from './FightResult'
import { Portrait } from './Portrait'
import { useBecameTrue, useJustRolled, useReveal } from './reveal'
import { daySeal, pageSeal, windowNudge } from '@questender/engine/rank'
import { useRank } from '../rank/RankContext'
import { campaignBaseColor } from './colors'
import { Seal } from './rank/Seal'
import { XpToast } from './rank/XpToast'

/** Month and weekday parts for the sheet header; weekend pages span Sat to Sun. */
function sheetParts(first: ISODate, last: ISODate) {
  const a = parseISO(first)
  const b = parseISO(last)
  const month = (d: { year: number; month: number; day: number }) =>
    new Date(d.year, d.month - 1, d.day).toLocaleString('en', { month: 'long' })
  const same = first === last
  return {
    num: same ? `${a.day}` : `${a.day}–${b.day}`,
    month: a.month === b.month ? month(a) : `${month(a)} – ${month(b)}`,
    weekday: same ? WEEKDAY_NAMES[weekday(first)] : `${WEEKDAY_NAMES[weekday(first)]}–${WEEKDAY_NAMES[weekday(last)]}`,
    year: b.year,
  }
}

interface Props {
  state: GameState
  day: Day
  dispatch: (a: Action) => void
  /** The player's local date (ISO). */
  today: string
  /** Turn to the next page; undefined when that isn't possible yet. */
  onNext?: () => void
  /** Why the next page isn't available (from the desk). */
  nextHint?: string
  /** The run's id on the desk (Rank records seals per run). */
  slotId?: string
}

/** The page's wax seal, a gentle nudge, and what the page just earned. */
function SealRow({ state, today, slotId, lockedUntil }: { state: GameState; today: string; slotId?: string; lockedUntil: string | null }) {
  const rank = useRank()
  const key = `${slotId}:${state.dayIndex}`
  const fresh = !!rank?.events.some((e) => e.kind === 'page' && e.slot === slotId && e.page === state.dayIndex)
  const freshGold = !!rank?.events.some((e) => e.kind === 'gold')
  const [pressed, setPressed] = useState<string | null>(null)
  const [goldPressed, setGoldPressed] = useState(false)
  if (fresh && pressed !== key) setPressed(key)
  if (freshGold && !goldPressed) setGoldPressed(true)
  if (!rank || !slotId) return null
  const kind = pageSeal(rank.record, slotId, state.dayIndex)
  const gold = daySeal(rank.record, today as ISODate)?.kind === 'gold'
  const nudge = windowNudge(rank.record, today as ISODate)
  const showNudge = !nudge.todaySealed && nudge.sealed > 0
  const camp = campaign(state.campaignId)
  const next = state.dayIndex + 1
  // The campaign's initial, pressed into its seal ("The Lamp at Brightwatch" → L).
  const mark = camp.title.replace(/^(the|a|an)\s+/i, '').charAt(0)
  // 120px here; smaller on phones (rank-seals.css).
  const big = 120
  return (
    <>
      <div className="seal-mark">
        <div className="seals">
          {kind === 'late' && <Seal kind="late" size={Math.round(big * 0.7)} label="Page completed after its day" />}
          {kind === 'sealed' && <Seal kind="sealed" color={campaignBaseColor(state.campaignId)} mark={mark} size={big} press={pressed === key} label="Sealed on its day" />}
          {gold && <Seal kind="gold" design={rank.record.goldSealDesign} size={Math.round(big * 0.75)} press={goldPressed} delay={pressed === key ? 1.35 : 0} label="Gold seal: every campaign sealed today" />}
        </div>
        <XpToast slotId={slotId} />
      </div>
      {(showNudge || (lockedUntil && next < camp.pages.length)) && (
        <div className="seal-after">
          {showNudge && <p className="seal-nudge">Seal today to keep your {nudge.sealed}/{nudge.of}</p>}
          {lockedUntil && next < camp.pages.length && (
            <div className="tomorrow-card" role="note" aria-label="The next page, locked">
              <b>Next page: {dayLabel(camp, next).date}</b>
              <br />
              {daysBetween(today, lockedUntil) <= 1 ? 'Unlocks at midnight' : `Unlocks ${formatShort(lockedUntil)}`}
            </div>
          )}
        </div>
      )}
    </>
  )
}

export function DayView({ state, day, dispatch, today, onNext, nextHint, slotId }: Props) {
  // Get the 3D dice ready (in the player's dice look) while the page is read.
  const page = useRef<HTMLElement>(null)
  useEffect(() => {
    if (page.current) prepareDice(page.current)
  }, [state.campaignId])
  const camp = campaign(state.campaignId)
  const realDate = pageDate(camp, state.dayIndex, state.startDate)
  const realEnd = pageEndDate(camp, state.dayIndex, state.startDate)
  const inWorld = dayLabel(camp, state.dayIndex).date
  const lotteryToday = isLotteryPage(camp, state.dayIndex, state.startDate)
  const lockedUntil = nextPageLockedUntil(state, today)
  const p = state.progress
  const pend = state.pending
  const sheet = sheetParts(realDate, realEnd)
  const letters = 'ABCDEFG'
  const [handoff, setHandoff] = useState<{ step: number; option: number; heroId: string } | null>(null)
  // A result that just happened is brought into view: the step whose roll was accepted, or the fight that ended.
  const justRolled = useJustRolled(pend?.type === 'check' ? pend.step : null)
  const fightJustEnded = useBecameTrue(!!p.combat?.done)
  const recap = recapFor(state)
  const opening = openingFor(state, day)

  const standing = day.combat
    ? (p.combat?.enemies ?? day.combat.enemies.map((defId) => ({ defId, defeated: false }))).filter((e) => !e.defeated).map((e) => e.defId)
    : day.dogfight
      ? (p.dogfight?.craft ?? day.dogfight.craft.map((defId) => ({ defId, downed: false }))).filter((c) => !c.downed).map((c) => c.defId)
      : []
  const sceneFoes = [...standing].sort((a, b) => Number(isBoss(b)) - Number(isBoss(a)))

  // Picking an option, from its button or its pin on the map: a hero handoff asks first.
  const choose = (si: number, oi: number, opt: Option) => {
    const hand = opt.effects?.find((e) => e.type === 'setHero')
    if (hand?.type === 'setHero') setHandoff({ step: si, option: oi, heroId: hand.heroId })
    else dispatch({ type: 'CHOOSE', step: si, option: oi })
  }
  const places = mapPlaces(state, day, letters, choose)

  return (
    <article ref={page} className="day">
      <Scene
        scene={day.scene}
        image={imageFor(state, day)}
        weather={day.weather}
        icons={day.icons ?? []}
        found={p.icons}
        places={places}
        disabled={!!pend}
        onFind={(index) => dispatch({ type: 'ICON', index })}
        actors={{
          hero: state.hero?.defId,
          friends: day.friends,
          mount: day.mount,
          // The foes still standing face the hero, bosses in front.
          foes: sceneFoes,
          boss: sceneFoes.length > 0 && isBoss(sceneFoes[0]),
          craft: !day.combat && !!day.dogfight,
        }}
      />
      <header className="day-header sheet-head">
        <div className="sheet-date">
          <span className="sr-only">{`${sheet.weekday}, ${sheet.month} ${sheet.num}, ${sheet.year}`}</span>
          <span className="sheet-num" aria-hidden="true">{sheet.num}</span>
          <span className="sheet-meta" aria-hidden="true">
            <span className="sheet-month">{sheet.month}</span>
            <span className="sheet-weekday">{sheet.weekday}, {sheet.year}</span>
          </span>
        </div>
        <div className="sheet-title">
          <h2>{day.title}</h2>
          <div className="day-num" title="In-world date">
            {inWorld}
          </div>
        </div>
      </header>

      {recap && (
        <p className="recap">
          <span className="recap-label">Last time</span> {recap}
        </p>
      )}
      <p className="narrative">
        {opening && <span className="page-opening">{opening} </span>}
        {day.text}
      </p>
      {day.note && <p className="note">{day.note}</p>}

      {pend?.type === 'pickpocket' && (
        <div className="callout">
          <p>
            You spot an unattended purse holding <b>
              {pend.amount} {rules(state).currencyName}
            </b>.
            {pend.amount === 4 && ' Taking this much will weigh on your conscience (−1 Virtue).'}
          </p>
          <div className="row">
            <button className="primary" onClick={() => dispatch({ type: 'PICKPOCKET', take: true })}>
              Take it
            </button>
            <button onClick={() => dispatch({ type: 'PICKPOCKET', take: false })}>Leave it</button>
          </div>
        </div>
      )}

      {day.steps.map((step, si) => {
        const chosen = p.steps[si]
        const available = stepAvailable(state, si)
        // Options hidden for this run (alternative versions of one choice) aren't counted or lettered.
        const shownIdx = step.options.flatMap((o, i) => (optionShown(state, o) ? [i] : []))
        const pickOne = shownIdx.length > 1
        return (
          <section key={si} className={`step ${pickOne && chosen !== null ? 'picked' : ''} ${chosen !== null ? 'done' : ''} ${stepLocked(state, si) && chosen === null ? 'locked' : ''}`}>
            {step.title && <h3>{step.title}</h3>}
            {pickOne && chosen === null && <div className="muted small">Choose one:</div>}
            <div className="options">
              {step.options.map((opt, oi) => {
                const isChosen = chosen === oi
                const isRolling = pend?.type === 'check' && pend.step === si && pend.option === oi
                if (chosen !== null && !isChosen) return null
                if (!optionShown(state, opt)) return null
                const locked = !meetsRequirement(state, opt.requires)
                return (
                  <div key={oi} className={`option ${isChosen ? 'chosen' : ''} ${locked ? 'legacy-locked' : ''}`}>
                    <button
                      className="option-btn"
                      disabled={!available || locked}
                      onClick={() => choose(si, oi, opt)}
                    >
                      {opt.at && !pickOne && <span className="map-mark" aria-hidden="true">{si + 1}</span>}
                      <span>{pickOne && !/^[A-Z]\)/.test(opt.label) ? `${letters[shownIdx.indexOf(oi)]}) ` : ''}{opt.label}</span>
                      {opt.check && (
                        <span className="check">
                          {state.hero ? checkFormula(state.hero, opt.check) : `d20 + ${TRAIT_NAMES[opt.check.trait]}`}
                          {opt.check.tags?.length ? <small> · {opt.check.tags.join(', ')}</small> : null}
                        </span>
                      )}
                      {opt.requires && chosen === null && <span className="legacy-req">{legacyLabel(state, opt.requires, locked)}</span>}
                    </button>
                    {chosen === null &&
                      opt.effects?.map((e, ei) => e.type === 'setHero' && <HeroPreviewButton key={ei} heroId={e.heroId} />)}
                    {opt.bands && chosen === null && !isRolling && <BandScale bands={opt.bands} />}
                    {isRolling && (
                      <RollPanel
                        state={state}
                        slots={[pend.slot]}
                        dispatch={dispatch}
                        confirmLabel="Accept result"
                        today={today}
                        bands={opt.bands}
                      />
                    )}
                    {isChosen && p.results[si] && <StepResult text={p.results[si]} reveal={justRolled === si} />}
                  </div>
                )
              })}
            </div>
            {p.results[si] && chosen === null && <StepResult text={p.results[si]} reveal={justRolled === si} />}
          </section>
        )
      })}

      {handoff && (
        <ConfirmHero
          heroId={handoff.heroId}
          replacesId={state.hero?.defId}
          count={{ campaign: state.campaignId, how: 'carry_on' }}
          onCancel={() => setHandoff(null)}
          onConfirm={() => {
            dispatch({ type: 'CHOOSE', step: handoff.step, option: handoff.option })
            setHandoff(null)
          }}
        />
      )}

      {day.dogfight && <DogfightView state={state} day={day} dispatch={dispatch} />}

      {day.combat && (
        <section className="step combat">
          <h3>Combat</h3>
          <div className="enemies">
            {(p.combat?.enemies ?? startCombat(day.combat.enemies, campaignEntry(state.campaignId)?.enemyHealth).enemies).map((e, i) => {
              const def = enemy(e.defId)
              const max = e.max ?? enemyHealth(def, campaignEntry(state.campaignId)?.enemyHealth)
              const hp = e.defeated ? 0 : Math.min(e.hp ?? max, max)
              return (
                <div key={i} className={`enemy ${e.defeated ? 'defeated' : ''} ${isBoss(e.defId) ? 'boss' : ''}`} title={def.text}>
                  <Portrait id={e.defId} name={def.name} className="foe-portrait" decorative />
                  {isBoss(e.defId) && <span className="boss-tag">Boss</span>}
                  <b>{def.name}</b>
                  <span className="foe-hp" aria-hidden="true" style={{ ['--pct' as string]: `${(100 * hp) / max}%` }} />
                  <span>
                    Health {hp} of {max}
                  </span>
                  <span>Hit on {def.ac}+ · Deals {def.dmg} · Block on {def.hits}+</span>
                </div>
              )
            })}
          </div>
          {p.combat && !p.combat.done && <div className="muted small">{`Round ${p.combat.round} of ${maxRounds(state)}`}</div>}
          {p.combat?.done && <FightResult state={state} won={p.combat.won} outcome={p.combat.outcome} reveal={fightJustEnded} />}
          {pend?.type === 'combat' ? (
            <RollPanel state={state} slots={pend.slots} dispatch={dispatch} confirmLabel="Resolve round" today={today} />
          ) : (
            !p.combat?.done && (
              <button
                className="primary"
                disabled={!!pend || !stepsDone(state)}
                onClick={() => dispatch({ type: 'ROLL_ROUND' })}
              >
                {p.combat ? `Roll round ${p.combat.round}` : 'Begin the fight'}
              </button>
            )
          )}
        </section>
      )}

      {(day.rest || lotteryToday) && (
        <section className="step">
          <h3>{day.rest && lotteryToday ? 'Rest & lottery' : day.rest ? 'Rest' : 'Sunday lottery'}</h3>
          <div className="row">
            {day.rest && (
              <button className="rest-btn" disabled={p.rested || !!pend} onClick={() => dispatch({ type: 'REST' })}>
                {p.rested ? 'Rested' : 'Take a Rest'}
              </button>
            )}
            {lotteryToday && !p.lottery && (
              <button disabled={!!pend} onClick={() => dispatch({ type: 'LOTTERY' })} title={`d6: −2, −1, +1, +2, +3, +4 ${rules(state).currencyName}`}>
                Play the lottery (d6)
              </button>
            )}
          </div>
          {lotteryToday && p.lottery && (
            <div className={`lottery-result ${(p.lotteryResult?.amount ?? 0) >= 0 ? 'won' : 'lost'}`} aria-live="polite" aria-label="Lottery result">
              {p.lotteryResult ? (
                <>
                  <span className="lottery-die" aria-hidden="true">{p.lotteryResult.roll}</span>
                  <span>
                    <strong>
                      {p.lotteryResult.amount >= 0 ? `You win ${p.lotteryResult.amount}` : `You lose ${-p.lotteryResult.amount}`} {rules(state).currencyName}
                    </strong>
                    <br />
                    <span className="small">Lottery: rolled {p.lotteryResult.roll} on a d6. Your purse: {state.hero?.glint ?? 0} {rules(state).currencyName}.</span>
                  </span>
                </>
              ) : (
                <strong>Lottery played</strong>
              )}
            </div>
          )}
        </section>
      )}

      {day.shop && <Shop state={state} shop={day.shop} dispatch={dispatch} />}
      {day.dock && <DockView state={state} dock={day.dock} dispatch={dispatch} />}

      <footer className="day-footer">
        <PageEnd state={state} day={day} today={today} lockedUntil={lockedUntil} onNext={onNext} nextHint={nextHint} />
        {canAdvance(state) && <SealRow state={state} today={today} slotId={slotId} lockedUntil={lockedUntil} />}
      </footer>
    </article>
  )
}

/** What's left on this page, in plain words. */
function remaining(state: GameState, day: Day): string[] {
  const left: string[] = []
  if (state.pending) left.push(state.pending.type === 'combat' ? 'Resolve the round you just rolled.' : 'Finish the roll in progress (press Accept result).')
  const open = state.progress.steps.filter((x) => x === null).length
  if (open) left.push(`Complete ${open === 1 ? 'the last step' : `the ${open} remaining steps`} above.`)
  if (day.combat && !state.progress.combat?.done) left.push(state.progress.combat ? 'Finish the fight.' : 'Fight: press Begin the fight once the steps are done.')
  if (day.dogfight && state.ship && !state.progress.dogfight?.done) left.push('Finish the ship battle.')
  return left
}

// A check's result opens with the roll ("You rolled 14." or "Natural 1 — automatic failure."): see
// the engine's resolveCheck. The roll shows as a small label; what happened is the story, set large.
const ROLL_PREFIX = /^(You rolled \d+\.|Natural 1 — automatic failure\.)\s*/

/** What came of a step: the high point of the page, so it reads like the story above it. */
export function StepResult({ text, reveal = false }: { text: string; reveal?: boolean }) {
  const ref = useReveal<HTMLParagraphElement>(reveal)
  const m = ROLL_PREFIX.exec(text)
  const story = m ? text.slice(m[0].length) : text
  return (
    <p className="result" ref={ref} tabIndex={-1}>
      {m && (
        <>
          <span className={`result-roll ${m[1].startsWith('Natural 1') ? 'nat1' : ''}`}>{m[1]}</span>{' '}
        </>
      )}
      <span className="result-story">{story}</span>
    </p>
  )
}

interface EndProps {
  state: GameState
  day: Day
  today: string
  lockedUntil: string | null
  onNext?: () => void
  nextHint?: string
}

/**
 * The bottom of the page: either what's left to do, or that the page is done
 * and exactly what happens next (turn the page now, or come back on a date).
 */
function PageEnd({ state, day, today, lockedUntil, onNext, nextHint }: EndProps) {
  if (!canAdvance(state)) {
    const left = remaining(state, day)
    return (
      <div className="page-end todo">
        <h3>Not done yet</h3>
        {left.length ? (
          <ul>
            {left.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        ) : (
          <p>Finish everything on this page to move on.</p>
        )}
      </div>
    )
  }
  const optional = day.rest && !state.progress.rested ? ' You can still take a Rest above before you go.' : day.shop ? ' The shop above closes once you turn the page.' : ''
  if (lockedUntil) {
    const n = daysBetween(today, lockedUntil)
    return (
      <div className="page-end done" data-tour="page-locked">
        <h3>✓ Page complete</h3>
        <p>
          That’s everything for today. One new page unlocks each real day, so the story continues{' '}
          <b>{n === 1 ? 'tomorrow' : `in ${n} days`}</b>, on {formatShort(lockedUntil)}.{optional}
        </p>
        <p className="muted small">Until then you can look over your hero, read the Journal, or play a page in another campaign.</p>
      </div>
    )
  }
  return (
    <div className="page-end done">
      <h3>✓ Page complete</h3>
      <p>Your progress is saved.{optional}</p>
      {onNext ? (
        <>
          <button className="primary big" data-tour="next-page" onClick={onNext}>
            Turn to the next page ›
          </button>
          {nextHint && <p className="muted small">{nextHint}</p>}
        </>
      ) : (
        nextHint && <p className="muted small">{nextHint}</p>
      )}
    </div>
  )
}
