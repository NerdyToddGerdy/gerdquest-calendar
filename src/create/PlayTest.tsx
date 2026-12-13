import { useEffect, useRef, useState } from 'react'
import { formatShort, type ISODate } from '@questender/engine/calendar'
import type { FromFrame, PlaytestDay, ToFrame } from './playtestMessages'

/** Screen sizes to try the game at (CSS pixels). */
const SIZES = [
  ['phone', 'Phone', 390, 760],
  ['tablet', 'Tablet', 820, 900],
  ['desktop', 'Desktop', 1280, 820],
] as const
type Size = (typeof SIZES)[number][0]

/**
 * Play the draft in the real game: the game's own page in a frame, with a run
 * of the draft on its desk. Every day is open at first; pick another "today"
 * to see the campaign as a player would on that date. Nothing is kept: the
 * frame has storage of its own that ends with it, and no account.
 */
export function PlayTest({ pack: live, onClose }: { pack: Record<string, unknown>; onClose: () => void }) {
  // The draft as it was when the play-test opened: later edits don't restart it (Start over does).
  const [pack, setPack] = useState(live)
  const [run, setRun] = useState(1)
  const [heroId, setHeroId] = useState<string | undefined>(undefined)
  const [size, setSize] = useState<Size>('phone')
  const [days, setDays] = useState<PlaytestDay[]>([])
  const [heroes, setHeroes] = useState<{ id: string; name: string }[]>([])
  const [today, setToday] = useState<ISODate | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  // Read by the message handler without restarting it.
  const want = useRef({ pack, run, heroId, today })
  useEffect(() => {
    want.current = { pack, run, heroId, today }
  })

  useEffect(() => {
    const onMessage = (e: MessageEvent<FromFrame>) => {
      const win = frame.current?.contentWindow
      if (!win || e.source !== win || e.origin !== location.origin) return
      const m = e.data
      if (m.type === 'ready') {
        const w = want.current
        win.postMessage({ type: 'start', pack: w.pack, seed: w.run, heroId: w.heroId, today: w.today } satisfies ToFrame, location.origin)
      } else if (m.type === 'started') {
        setDays(m.days)
        setHeroes(m.heroes)
        setHeroId(m.heroId)
        setToday(m.today)
        setError(null)
      } else setError(m.message)
    }
    addEventListener('message', onMessage)
    return () => removeEventListener('message', onMessage)
  }, [])

  const restart = (o: { latest?: boolean; hero?: string } = {}) => {
    if (o.latest) setPack(live)
    if (o.hero !== undefined) setHeroId(o.hero)
    setDays([])
    setRun((n) => n + 1)
  }
  const pickDay = (date: ISODate) => {
    setToday(date)
    frame.current?.contentWindow?.postMessage({ type: 'today', date } satisfies ToFrame, location.origin)
  }

  const [, , width, height] = SIZES.find((s) => s[0] === size)!
  const todayIndex = today ? days.filter((d) => d.date <= today).length - 1 : -1
  return (
    <section className="st-playtest" aria-label="Play-test">
      <div className="st-list-head">
        <h3>Play-test</h3>
        <button type="button" onClick={() => restart({ latest: true })}>Start over (latest draft, new dice)</button>
        <button type="button" onClick={onClose}>Close the play-test</button>
      </div>
      <p className="st-hint">The real game, with this draft on its desk. Nothing you do here is kept, and your own desk isn't touched.</p>
      <div className="st-pt-controls">
        <fieldset className="st-row">
          <legend>Screen</legend>
          {SIZES.map(([k, label, w]) => (
            <label key={k}>
              <input type="radio" name="st-pt-size" checked={size === k} onChange={() => setSize(k)} /> {label} <span className="st-hint">({w}px)</span>
            </label>
          ))}
        </fieldset>
        {days.length > 0 && (
          <label>
            Pretend today is{' '}
            <select value={today} onChange={(e) => pickDay(e.target.value)}>
              {days.map((d, i) => (
                <option key={d.date} value={d.date}>
                  Day {i + 1}, {formatShort(d.date)}: {d.title}
                </option>
              ))}
              {/* The last page may cover more than one date (a weekend): its end opens it all. */}
              {today && todayIndex >= 0 && !days.some((d) => d.date === today) && <option value={today}>Day {todayIndex + 1}, {formatShort(today)} (every day open)</option>}
            </select>
          </label>
        )}
        {heroes.length > 1 && (
          <label>
            Hero{' '}
            <select value={heroId ?? heroes[0]!.id} onChange={(e) => restart({ hero: e.target.value })}>
              {heroes.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && <p role="alert" className="st-error">{error}</p>}
      <div className="st-pt-frame" style={{ width: `min(100%, ${width}px)`, height }}>
        <iframe key={run} ref={frame} src="../play/?playtest" title="Play-test: the game with this draft" />
      </div>
    </section>
  )
}
