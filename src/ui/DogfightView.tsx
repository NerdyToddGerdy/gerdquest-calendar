import type { Action } from '@questender/engine/state'
import { stepsDone } from '@questender/engine/state'
import type { Day, GameState } from '@questender/engine/types'
import { craftDef, shipStat } from '@questender/engine/vehicle'
import { FightResult } from './FightResult'
import { useBecameTrue } from './reveal'
import { Portrait } from './Portrait'
import { RollPanel } from './RollPanel'

/** A ship-to-ship fight on the current page. */
export function DogfightView({ state, day, dispatch }: { state: GameState; day: Day; dispatch: (a: Action) => void }) {
  const df = day.dogfight!
  const p = state.progress
  const pend = state.pending
  const fight = p.dogfight
  const justEnded = useBecameTrue(!!fight?.done)
  const craft = fight?.craft ?? df.craft.map((defId) => ({ defId, downed: false }))
  return (
    <section className="step combat dogfight">
      <h3>Dogfight</h3>
      {state.ship && (
        <div className="muted small">
          {state.ship.name}: Aim +{shipStat(state.ship, 'aim')} · Evasion +{shipStat(state.ship, 'evasion')} · Shield {shipStat(state.ship, 'shield')}
        </div>
      )}
      <div className="enemies">
        {craft.map((c, i) => {
          const def = craftDef(c.defId)
          return (
            <div key={i} className={`enemy ${c.downed ? 'defeated' : ''}`} title={def.text}>
              <Portrait id={c.defId} name={def.name} className="foe-portrait" decorative />
              <b>{def.name}</b>
              <span>Take out on Aim {def.evade}+</span>
              <span>
                Its Aim {def.aim} · {def.dmg} dmg ({def.reduced} if evaded)
              </span>
            </div>
          )
        })}
      </div>
      {fight && !fight.done && <div className="muted small">{`Volley ${fight.round} of ${df.rounds}`}</div>}
      {fight?.done && <FightResult state={state} won={fight.won} outcome={fight.outcome} reveal={justEnded} />}
      {!state.ship ? (
        <p className="muted">You have no ship for this fight.</p>
      ) : pend?.type === 'dogfight' ? (
        <RollPanel state={state} slots={pend.slots} dispatch={dispatch} confirmLabel="Resolve volley" />
      ) : (
        !fight?.done && (
          <button className="primary" disabled={!!pend || !stepsDone(state)} onClick={() => dispatch({ type: 'ROLL_VOLLEY' })}>
            {fight ? `Roll volley ${fight.round}` : 'Engage'}
          </button>
        )
      )}
    </section>
  )
}
