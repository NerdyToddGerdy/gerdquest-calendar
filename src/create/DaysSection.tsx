import { lazy, Suspense, useId, useState } from 'react'
import { WEEKDAY_NAMES, formatLong, weekday } from '@questender/engine/calendar'
import { MAX_FRIENDS, type Day, type Fight } from '@questender/engine/types'
import { Area, Check, MultiSelect, Num, Pick, Text } from './fields'
import { replaceAt } from './lists'
import { imageUrl } from '../ui/imageUrl'
import { DayImage } from './DayImage'
import { monthTabs } from './dayLayout'
import { ACTION_LABELS, ACTIONS, actionOf, datePages, datingOf, newDay, pageDates, setAction, type DraftPack } from './model'
import { EffectsEditor, StepsEditor, type Choices } from './steps'
import type { StudioClient } from './studioClient'

// Only needed on a day with a picture, so it loads then.
const OtherPictures = lazy(() => import('./OtherPictures'))

const WEATHER = [['', 'None'], ['rain', 'Rain'], ['snow', 'Snow'], ['pollen', 'Drifting pollen'], ['glints', 'Glints of light'], ['smoke', 'Smoke or mist']] as const
const SCENES = [
  ['inn', 'Inn'], ['harbor', 'Harbour'], ['tower', 'Tower'], ['cellar', 'Cellar'], ['depths', 'Depths'],
  ['seacave', 'Sea cave'], ['station', 'Station'], ['bridge', 'Ship bridge'], ['space', 'Space'], ['wreck', 'Wreck'],
] as const

export interface DayChoices extends Choices {
  enemies: (readonly [string, string])[]
  craft: (readonly [string, string])[]
  friends: (readonly [string, string])[]
}

/**
 * The days: a calendar of pages on their real weekdays, a tab for each month,
 * each day's picture behind its tile (framed as the game frames it), and the
 * editor for the one picked.
 */
export function DaysSection({ pack, onChange, choices, client }: { pack: DraftPack; onChange: (p: DraftPack) => void; choices: DayChoices; client: StudioClient | null }) {
  const [at, setAt] = useState(0)
  const i = Math.min(at, pack.pages.length - 1)
  const dating = datingOf(pack)
  const setPages = (pages: Day[]) => onChange(datePages({ ...pack, pages }, dating))
  const day = pack.pages[i]
  const tabs = monthTabs(pack)
  // The month shown is always the picked day's: a tab picks its first day.
  const tab = tabs.find((t) => t.pages.includes(i)) ?? tabs[0]!
  const ids = useId()

  const move = (from: number, to: number) => {
    if (to < 0 || to >= pack.pages.length) return
    const pages = [...pack.pages]
    const [d] = pages.splice(from, 1)
    pages.splice(to, 0, d!)
    setPages(pages)
    setAt(to)
  }

  return (
    <div className="st-section st-days">
      <h2>Days</h2>
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Months" className="st-month-tabs">
          {tabs.map((t) => (
            <button
              key={t.month}
              type="button"
              role="tab"
              id={`${ids}-tab-${t.month}`}
              aria-selected={t === tab}
              aria-controls={`${ids}-panel`}
              tabIndex={t === tab ? 0 : -1}
              onClick={() => setAt(t.pages[0]!)}
              onKeyDown={(e) => {
                // Arrow keys move between months, as tabs do.
                const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
                if (!step) return
                e.preventDefault()
                const next = tabs[(tabs.indexOf(t) + step + tabs.length) % tabs.length]!
                setAt(next.pages[0]!)
                document.getElementById(`${ids}-tab-${next.month}`)?.focus()
              }}
            >
              {t.label} <span className="st-hint">({t.pages.length})</span>
            </button>
          ))}
        </div>
      )}
      <div id={`${ids}-panel`} role={tabs.length > 1 ? 'tabpanel' : undefined} aria-labelledby={tabs.length > 1 ? `${ids}-tab-${tab.month}` : undefined}>
        {tabs.length === 1 && tab.month > 0 && <h3 className="st-month-name">{tab.label}</h3>}
        <div className="st-cal-head" aria-hidden="true">
          {[...WEEKDAY_NAMES.slice(1), WEEKDAY_NAMES[0]!].map((w) => (
            <span key={w}>{w.slice(0, 3)}</span>
          ))}
        </div>
        <ol className="st-calendar" aria-label="Days of the campaign">
          {Array.from({ length: tab.lead }, (_, k) => (
            <li key={`lead-${k}`} className="st-cal-blank" aria-hidden="true" />
          ))}
          {tab.pages.map((j) => {
            const d = pack.pages[j]!
            const dates = pageDates(pack, d)
            const wd = dates[0] ? weekday(dates[0]) : null
            const pic = d.image ? imageUrl(d.image.key) : null
            return (
              <li key={d.id} className={dates.length > 1 ? 'st-cal-weekend' : undefined}>
                <button type="button" aria-current={j === i ? 'true' : undefined} onClick={() => setAt(j)}>
                  <span className="st-cal-top">
                    <span className="st-cal-num">{j + 1}</span>
                    <span className="st-cal-day">
                      {wd === null ? '' : WEEKDAY_NAMES[wd].slice(0, 3)}
                      {dates.length > 1 ? '+Sun' : ''}
                    </span>
                  </span>
                  {/* The whole picture, small: the tile is for finding a day, not for framing. */}
                  {pic && <img className="st-cal-thumb" src={pic} alt="" loading="lazy" />}
                  <span className="st-cal-title">{d.title}</span>
                  <span className="st-cal-kind">{ACTION_LABELS[actionOf(d)].split(' ')[0]}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="st-day-tools">
        <button type="button" onClick={() => { setPages([...pack.pages, newDay(pack)]); setAt(pack.pages.length) }}>Add a day at the end</button>
        <p className="st-hint">Once a campaign is published, players' saved runs need every day to stay where it is: add new days at the end.</p>
      </div>

      {day && (
        <DayEditor
          key={day.id}
          day={day}
          pack={pack}
          onChange={(d) => onChange({ ...pack, pages: replaceAt(pack.pages, i, d) })}
          choices={choices}
          client={client}
          bar={
            <>
              <button type="button" className="st-small" onClick={() => setAt(i - 1)} disabled={i === 0} aria-label="Previous day">◀</button>
              <button type="button" className="st-small" onClick={() => setAt(i + 1)} disabled={i === pack.pages.length - 1} aria-label="Next day">▶</button>
              <span className="st-divider" />
              <button type="button" className="st-small" onClick={() => move(i, i - 1)} disabled={i === 0}>Move this day earlier</button>
              <button type="button" className="st-small" onClick={() => move(i, i + 1)} disabled={i === pack.pages.length - 1}>Move this day later</button>
              <button type="button" className="st-small st-danger" disabled={pack.pages.length === 1} onClick={() => { setPages(pack.pages.filter((_, j) => j !== i)); setAt(Math.max(0, i - 1)) }}>
                Remove this day
              </button>
            </>
          }
        />
      )}
    </div>
  )
}

/**
 * One day, in three panels: the words, the picture, and what the player does.
 * The bar on top stays in view while the steps scroll, so it's always clear
 * which day is open.
 */
function DayEditor({ day, pack, onChange, choices, client, bar }: { day: Day; pack: DraftPack; onChange: (d: Day) => void; choices: DayChoices; client: StudioClient | null; bar: React.ReactNode }) {
  const kind = actionOf(day)
  const dates = pageDates(pack, day)
  const when = dates[0] ? (dates.length > 1 ? `${formatLong(dates[0])}, and Sunday` : formatLong(dates[0])) : null
  return (
    <div className="st-day">
      <div className="st-day-bar">
        <h3>
          Day {pack.pages.indexOf(day) + 1}
          {when && <small>{when}</small>}
        </h3>
        <div className="st-day-actions">{bar}</div>
      </div>
      <div className="st-day-grid">
        <fieldset className="st-panel">
          <legend>Words</legend>
          <Text label="Title" value={day.title} onChange={(title) => onChange({ ...day, title })} />
          <Area label="Text" value={day.text} onChange={(text) => onChange({ ...day, text })} rows={9} hint="What the player reads. Don't name weekdays: they come from the real calendar." />
          <Area label="Note (optional)" value={day.note ?? ''} onChange={(note) => onChange({ ...day, note: note || undefined })} rows={2} />
        </fieldset>
        <DayImage className="st-panel" day={day} onChange={onChange} client={client} explore={kind === 'explore'}>
          {(day.image || day.imageIf) && (
            <Suspense fallback={null}>
              <OtherPictures day={day} pack={pack} onChange={onChange} client={client} />
            </Suspense>
          )}
          <Pick label="Drawn background (when there's no picture)" value={(day.scene as (typeof SCENES)[number][0]) ?? 'inn'} options={SCENES} onChange={(scene) => onChange({ ...day, scene })} />
          <Pick
            label="Weather"
            value={day.weather ?? ''}
            options={WEATHER}
            onChange={(w) => onChange({ ...day, weather: w || undefined })}
            hint="Moves gently over the picture. Players who turn motion off don't see it, so don't rely on it in the text."
          />
          <MultiSelect
            label="Friends in the scene"
            values={day.friends ?? []}
            options={choices.friends}
            onChange={(ids) => onChange({ ...day, friends: ids.length ? ids.slice(0, MAX_FRIENDS) : undefined })}
            empty="None yet: add some on the Characters page."
            hint={`Up to ${MAX_FRIENDS}, the first nearest the hero. The game adds the hero and any foes itself.`}
          />
          {choices.friends.length > 0 && (
            <Pick
              label="The hero rides"
              value={day.mount ?? ''}
              options={[['', 'Nobody: the hero stands'], ...choices.friends]}
              onChange={(mount) => onChange({ ...day, mount: mount || undefined, friends: mount && day.friends?.includes(mount) ? (day.friends.length > 1 ? day.friends.filter((f) => f !== mount) : undefined) : day.friends })}
              hint="For a day in the air. Use a friend whose picture shows them flying; set where the hero sits on the Characters page."
            />
          )}
        </DayImage>
      </div>

      <fieldset className="st-panel">
        <legend>What happens</legend>
        <Pick
          label="What the player does"
          value={kind}
          options={ACTIONS.map((a) => [a, ACTION_LABELS[a]] as const)}
          onChange={(k) => onChange(setAction(day, k, choices.enemies[0]?.[0], choices.craft[0]?.[0]))}
        />
        {day.combat && <FightEditor what="Foes" fight={day.combat} picks={day.combat.enemies} all={choices.enemies} choices={choices} onChange={(f, enemies) => onChange({ ...day, combat: { ...f, enemies } })} />}
        {day.dogfight && <FightEditor what="Enemy craft" fight={day.dogfight} picks={day.dogfight.craft} all={choices.craft} choices={choices} onChange={(f, craft) => onChange({ ...day, dogfight: { ...f, craft } })} />}
        {day.shop && (
          <fieldset>
            <legend>For sale</legend>
            {choices.items.map(([id, name]) => {
              const row = day.shop!.items.find((x) => x.id === id)
              return (
                <div key={id} className="st-row">
                  <Check label={name} checked={!!row} onChange={(on) => onChange({ ...day, shop: { ...day.shop!, items: on ? [...day.shop!.items, { id, price: 5 }] : day.shop!.items.filter((x) => x.id !== id) } })} />
                  {row && <Num label={`Price of ${name}`} value={row.price} min={0} onChange={(price) => onChange({ ...day, shop: { ...day.shop!, items: day.shop!.items.map((x) => (x.id === id ? { ...x, price } : x)) } })} />}
                </div>
              )
            })}
          </fieldset>
        )}
        {day.rest && <p className="st-hint">A rest day: the hero recovers health and uses of their abilities.</p>}

        <h4>{kind === 'combat' || kind === 'dogfight' ? 'Before the fight' : 'Steps'}</h4>
        {kind === 'explore' && <p className="st-hint">On an explore day the player can do these steps in any order.</p>}
        <StepsEditor steps={day.steps} onChange={(steps) => onChange({ ...day, steps })} choices={choices} />
      </fieldset>
    </div>
  )
}

function FightEditor({ what, fight, picks, all, choices, onChange }: { what: string; fight: Fight; picks: string[]; all: (readonly [string, string])[]; choices: Choices; onChange: (f: Fight, picks: string[]) => void }) {
  const { win, lose, rounds, intro, winText, loseText } = fight
  const f: Fight = { rounds, intro, winText, loseText, win, lose }
  return (
    <fieldset>
      <legend>The fight</legend>
      <MultiSelect label={what} values={picks} options={all} onChange={(next) => onChange(f, next)} empty={`None yet: add some on the Foes page.`} hint={`Search ${what.toLowerCase()} to put in the fight, in the order they come.`} />
      <Num label="Rounds to win in" value={rounds} min={1} max={10} onChange={(r) => onChange({ ...f, rounds: r }, picks)} />
      <Area label="How it starts" value={intro} onChange={(v) => onChange({ ...f, intro: v }, picks)} rows={2} />
      <Area label="If the hero wins" value={winText} onChange={(v) => onChange({ ...f, winText: v }, picks)} rows={2} />
      <EffectsEditor effects={win} onChange={(v) => onChange({ ...f, win: v }, picks)} choices={choices} />
      <Area label="If the hero loses" value={loseText} onChange={(v) => onChange({ ...f, loseText: v }, picks)} rows={2} />
      <EffectsEditor effects={lose} onChange={(v) => onChange({ ...f, lose: v }, picks)} choices={choices} />
    </fieldset>
  )
}
