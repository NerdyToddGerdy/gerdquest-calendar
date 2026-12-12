import { useState } from 'react'
import { WEEKDAY_NAMES, weekday } from '@questender/engine/calendar'
import type { Day, Fight } from '@questender/engine/types'
import { Area, Check, Num, Pick, Text } from './fields'
import { replaceAt } from './lists'
import { DayImage } from './DayImage'
import { ACTION_LABELS, ACTIONS, actionOf, datePages, datingOf, newDay, pageDates, setAction, type DraftPack } from './model'
import { EffectsEditor, StepsEditor, type Choices } from './steps'
import type { StudioClient } from './studioClient'

const SCENES = [
  ['inn', 'Inn'], ['harbor', 'Harbour'], ['tower', 'Tower'], ['cellar', 'Cellar'], ['depths', 'Depths'],
  ['seacave', 'Sea cave'], ['station', 'Station'], ['bridge', 'Ship bridge'], ['space', 'Space'], ['wreck', 'Wreck'],
] as const

export interface DayChoices extends Choices {
  enemies: (readonly [string, string])[]
  craft: (readonly [string, string])[]
}

/** The days: a calendar of pages with their real weekdays, and the editor for the one picked. */
export function DaysSection({ pack, onChange, choices, client }: { pack: DraftPack; onChange: (p: DraftPack) => void; choices: DayChoices; client: StudioClient | null }) {
  const [at, setAt] = useState(0)
  const i = Math.min(at, pack.pages.length - 1)
  const dating = datingOf(pack)
  const setPages = (pages: Day[]) => onChange(datePages({ ...pack, pages }, dating))
  const day = pack.pages[i]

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
      <ol className="st-calendar" aria-label="Days of the campaign">
        {pack.pages.map((d, j) => {
          const dates = pageDates(pack, d)
          const wd = dates[0] ? weekday(dates[0]) : null
          return (
            <li key={d.id}>
              <button type="button" aria-current={j === i ? 'true' : undefined} onClick={() => setAt(j)}>
                <span className="st-cal-day">
                  {wd === null ? '' : WEEKDAY_NAMES[wd].slice(0, 3)}
                  {dates.length > 1 ? '+Sun' : ''}
                </span>
                <span className="st-cal-num">{j + 1}</span>
                <span className="st-cal-title">{d.title}</span>
                <span className="st-cal-kind">{ACTION_LABELS[actionOf(d)].split(' ')[0]}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <div className="st-day-tools">
        <button type="button" onClick={() => { setPages([...pack.pages, newDay(pack)]); setAt(pack.pages.length) }}>Add a day at the end</button>
        <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0}>Move this day earlier</button>
        <button type="button" onClick={() => move(i, i + 1)} disabled={i === pack.pages.length - 1}>Move this day later</button>
        <button type="button" className="st-danger" disabled={pack.pages.length === 1} onClick={() => { setPages(pack.pages.filter((_, j) => j !== i)); setAt(Math.max(0, i - 1)) }}>
          Remove this day
        </button>
      </div>
      <p className="st-hint">Once a campaign is published, players' saved runs need every day to stay where it is: add new days at the end.</p>

      {day && <DayEditor key={day.id} day={day} pack={pack} onChange={(d) => onChange({ ...pack, pages: replaceAt(pack.pages, i, d) })} choices={choices} client={client} />}
    </div>
  )
}

function DayEditor({ day, pack, onChange, choices, client }: { day: Day; pack: DraftPack; onChange: (d: Day) => void; choices: DayChoices; client: StudioClient | null }) {
  const kind = actionOf(day)
  const dates = pageDates(pack, day)
  return (
    <div className="st-day">
      <h3>
        Day {pack.pages.indexOf(day) + 1}
        {dates[0] && <small> · {dates.map((d) => WEEKDAY_NAMES[weekday(d)]).join(' and ')} in {pack.authoredYear}</small>}
      </h3>
      <Text label="Title" value={day.title} onChange={(title) => onChange({ ...day, title })} />
      <Area label="Text" value={day.text} onChange={(text) => onChange({ ...day, text })} rows={6} hint="What the player reads. Don't name weekdays: they come from the real calendar." />
      <Area label="Note (optional)" value={day.note ?? ''} onChange={(note) => onChange({ ...day, note: note || undefined })} rows={2} />
      <DayImage day={day} onChange={onChange} client={client} explore={kind === 'explore'} />
      <Pick label="Drawn background (when there's no picture)" value={(day.scene as (typeof SCENES)[number][0]) ?? 'inn'} options={SCENES} onChange={(scene) => onChange({ ...day, scene })} />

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
    </div>
  )
}

function FightEditor({ what, fight, picks, all, choices, onChange }: { what: string; fight: Fight; picks: string[]; all: (readonly [string, string])[]; choices: Choices; onChange: (f: Fight, picks: string[]) => void }) {
  const { win, lose, rounds, intro, winText, loseText } = fight
  const f: Fight = { rounds, intro, winText, loseText, win, lose }
  return (
    <fieldset>
      <legend>The fight</legend>
      {all.length === 0 && <p className="st-hint">Add some under "Foes and goods" first.</p>}
      <fieldset>
        <legend>{what}</legend>
        {all.map(([id, name]) => (
          <Check key={id} label={name} checked={picks.includes(id)} onChange={(on) => onChange(f, on ? [...picks, id] : picks.filter((x) => x !== id))} />
        ))}
      </fieldset>
      <Num label="Rounds to win in" value={rounds} min={1} max={10} onChange={(r) => onChange({ ...f, rounds: r }, picks)} />
      <Area label="How it starts" value={intro} onChange={(v) => onChange({ ...f, intro: v }, picks)} rows={2} />
      <Area label="If the hero wins" value={winText} onChange={(v) => onChange({ ...f, winText: v }, picks)} rows={2} />
      <EffectsEditor effects={win} onChange={(v) => onChange({ ...f, win: v }, picks)} choices={choices} />
      <Area label="If the hero loses" value={loseText} onChange={(v) => onChange({ ...f, loseText: v }, picks)} rows={2} />
      <EffectsEditor effects={lose} onChange={(v) => onChange({ ...f, lose: v }, picks)} choices={choices} />
    </fieldset>
  )
}
