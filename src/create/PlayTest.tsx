import { useEffect, useRef, useState } from 'react'
import { TRAIT_NAMES } from '@questender/engine/types'
import type { FromWorker, PlayView, ToWorker } from './playtestMessages'

/**
 * Play the draft from day 1, every day open at once, with the real rules.
 * Runs in a worker (a fresh engine each time) and is never saved.
 */
export function PlayTest({ pack: live, onClose }: { pack: Record<string, unknown>; onClose: () => void }) {
  // The draft as it was when the play-test opened: later edits don't restart it (Start over does).
  const [pack, setPack] = useState(live)
  const worker = useRef<Worker | null>(null)
  const [view, setView] = useState<PlayView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [seed, setSeed] = useState(1)
  const [heroId, setHeroId] = useState<string | undefined>(undefined)

  useEffect(() => {
    const w = new Worker(new URL('./playtest.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = (e: MessageEvent<FromWorker>) => {
      if (e.data.type === 'view') {
        setView(e.data.view)
        setError(null)
      } else setError(e.data.message)
    }
    w.postMessage({ type: 'start', pack, seed, heroId } satisfies ToWorker)
    return () => w.terminate()
  }, [pack, seed, heroId])

  const send = (m: ToWorker) => worker.current?.postMessage(m)

  return (
    <section className="st-playtest" aria-label="Play-test">
      <div className="st-list-head">
        <h3>Play-test</h3>
        <button
          type="button"
          onClick={() => {
            setPack(live)
            setSeed((n) => n + 1)
          }}
        >
          Start over (latest draft, new dice)
        </button>
        <button type="button" onClick={onClose}>Close the play-test</button>
      </div>
      {error && <p role="alert" className="st-error">{error}</p>}
      {view && (
        <div aria-live="polite">
          {view.heroes.length > 1 && (
            <label>
              Hero{' '}
              <select value={heroId ?? view.heroes[0]!.id} onChange={(e) => setHeroId(e.target.value)}>
                {view.heroes.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </label>
          )}
          <p className="st-hint">
            Day {view.index + 1} of {view.total}
            {view.hero && ` · ${view.hero.name}, level ${view.hero.level}, health ${view.hero.hp}, coin ${view.hero.glint}`}
          </p>
          <h4>{view.title}</h4>
          <p className="st-pt-text">{view.text}</p>
          {view.steps.map((st, i) => (
            <div key={i} className="st-pt-step">
              {st.title && <h5>{st.title}</h5>}
              {st.chosen === null ? (
                <div className="st-pt-options">
                  {st.options.filter((o) => o.shown).map((o) => (
                    <button key={o.index} type="button" disabled={!o.open || view.pending.length > 0} onClick={() => send({ type: 'act', action: { type: 'CHOOSE', step: i, option: o.index } })}>
                      {o.label}
                      {o.check && ` (${TRAIT_NAMES[o.check]})`}
                      {!o.open && ' (locked)'}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="st-pt-result">{st.result}</p>
              )}
            </div>
          ))}
          {view.pending.length > 0 && (
            <div className="st-pt-roll">
              {view.pending.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <button type="button" onClick={() => send({ type: 'act', action: { type: 'CONFIRM' } })}>Confirm the roll</button>
            </div>
          )}
          {view.fight && (
            <div className="st-pt-fight">
              <p>{view.fight.foes.join(', ')}</p>
              {!view.fight.done && view.pending.length === 0 && view.steps.every((st) => st.chosen !== null) && (
                <button type="button" onClick={() => send({ type: 'roll' })}>{view.fight.started === false ? 'Start the fight' : 'Roll the next round'}</button>
              )}
              {view.fight.done && <p>{view.fight.won ? 'Won.' : 'Lost.'}</p>}
            </div>
          )}
          {view.needsRest && <button type="button" onClick={() => send({ type: 'act', action: { type: 'REST' } })}>Rest</button>}
          {view.canAdvance && !view.finished && <button type="button" className="st-primary" onClick={() => send({ type: 'next' })}>Turn to the next day</button>}
          {view.finished && <p><strong>The end.</strong> The campaign is finished.</p>}
          <p className="st-hint">Achievements earned so far: {view.earned.length ? view.earned.join(', ') : 'none yet'}.</p>
          <details>
            <summary>Journal</summary>
            <ul>
              {view.log.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </section>
  )
}
