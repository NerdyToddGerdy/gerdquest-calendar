// The end of a fight (combat or ship battle), big enough to see: who won,
// what came of it, and where the hero's health stands.
import { maxHp } from '@questender/engine/hero'
import type { GameState } from '@questender/engine/types'
import { useReveal } from './reveal'

/** `reveal`: the fight just ended, so the page moves to this. */
export function FightResult({ state, won, outcome, reveal = false }: { state: GameState; won: boolean; outcome?: string[]; reveal?: boolean }) {
  const ref = useReveal<HTMLDivElement>(reveal)
  return (
    <div ref={ref} tabIndex={-1} className={`fight-result ${won ? 'won' : 'lost'}`} aria-live="polite" aria-label="Fight result">
      <strong className="fight-verdict">{won ? 'Victory!' : 'Defeated'}</strong>
      {outcome && outcome.length > 0 && (
        <ul>
          {outcome.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
      <p className="fight-hp">
        Health {state.hero?.hp ?? 0} of {state.hero ? maxHp(state.hero) : 0}
      </p>
    </div>
  )
}
