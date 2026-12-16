import { useEffect, useRef, useState } from 'react'
import { ability, item, member } from '@questender/engine/content'
import { isD20, isNat1, isNat20, pickBand, slotTotal } from '@questender/engine/dice'
import { usesLeft } from '@questender/engine/hero'
import { d100Parts } from '@questender/engine/vehicle'
import { isFollower } from '@questender/engine/followers'
import { abilityReady, costLabel } from '@questender/engine/pools'
import type { Action } from '@questender/engine/state'
import type { Band, GameState, RollSlot } from '@questender/engine/types'
import { hasRerollKeepsake, rewardTheme } from '@questender/engine/rewards'
import { playedDates } from '@questender/engine/state'
import { weekStart } from '@questender/engine/calendar'
import { BandScale } from './BandScale'
import { can3d, lookAt, throwDice } from './dice3d'
import type { Sides } from '@gerdquest/dice'

interface Props {
  state: GameState
  slots: RollSlot[]
  dispatch: (a: Action) => void
  confirmLabel: string
  /** Outcome bands of the check being rolled; the band the total lands in is highlighted. */
  bands?: Band[]
  /** The player's date, for the once-a-week keepsake reroll. */
  today?: string
}

const SHAPES: Record<number, string> = {
  4: '50,6 94,88 6,88',
  6: '14,14 86,14 86,86 14,86',
  8: '50,4 90,50 50,96 10,50',
  10: '50,4 92,40 50,96 8,40',
  12: '50,5 94,38 78,90 22,90 6,38',
  20: '50,4 90,27 90,73 50,96 10,73 10,27',
  100: '50,4 90,27 90,73 50,96 10,73 10,27',
}

function DieFace({ slot }: { slot: RollSlot }) {
  const pts = SHAPES[slot.die] ?? SHAPES[20]
  return (
    <span className={`die-face ${isNat20(slot) ? 'nat20' : ''} ${isNat1(slot) ? 'nat1' : ''}`} data-die={`d${slot.die}`}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a labelled non-image (glyph or composed markup) with no image source
      role="img" aria-label={`d${slot.die} showing ${slot.natural}`} key={`${slot.id}-${slot.natural}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <polygon points={pts} className="die-body" strokeLinejoin="round" />
        {slot.die === 20 && <polygon points="50,24 74,66 26,66" className="die-facet" strokeLinejoin="round" />}
        {slot.die === 12 && <polygon points="50,28 70,42 62,66 38,66 30,42" className="die-facet" strokeLinejoin="round" />}
        {slot.die === 8 && <line x1="10" y1="50" x2="90" y2="50" className="die-facet" />}
        {isNat1(slot) && <path d="M52 14 L44 40 L56 52 L46 80" className="die-crack" />}
      </svg>
      <span className="die-num">{slot.natural}</span>
      <span className="die-kind">d{slot.die}</span>
    </span>
  )
}

/** One roll of one die, as text: a new roll (or a reroll) gives a new seed. */
const seedOf = (s: RollSlot) => `${s.id}:${s.die}:${s.natural}`

/**
 * Throws each new roll as 3D dice and reports whether they are still in the
 * air (the result stays hidden until they land). A seed is thrown once, so a
 * re-render, an added modifier or React's double effects in development
 * never throw it again; a reroll is a new seed and is thrown.
 */
function useThrow(slots: RollSlot[], panel: React.RefObject<HTMLDivElement | null>): { thrown: boolean; rolling: boolean } {
  const [thrown] = useState(can3d)
  const key = slots.map(seedOf).join('|')
  const [landed, setLanded] = useState(thrown ? '' : key)
  const started = useRef(new Map<string, Promise<void>>())
  useEffect(() => {
    if (!thrown) return
    let live = true
    let run = started.current.get(key)
    if (!run) {
      const seen = new Set([...started.current.keys()].flatMap((k) => k.split('|')))
      const dice = key.split('|').filter((seed) => !seen.has(seed)).map((seed) => {
        // The id may contain ':' itself, so read the die and number from the end.
        const [die, natural] = seed.split(':').slice(-2)
        return { sides: Number(die) as Sides, value: Number(natural) }
      })
      run = panel.current ? throwDice(dice, lookAt(panel.current), panel.current) : Promise.resolve()
      started.current.set(key, run)
    }
    run.finally(() => {
      if (live) setLanded(key)
    })
    return () => {
      live = false
    }
  }, [key, thrown, panel])
  return { thrown, rolling: thrown && landed !== key }
}

/**
 * Shows rolled dice and lets the player apply abilities, a Boon, items or
 * party members after seeing the result — then confirm.
 */
export function RollPanel({ state, slots, dispatch, confirmLabel, bands, today }: Props) {
  const [selected, setSelected] = useState(slots[0]?.id)
  const panel = useRef<HTMLDivElement>(null)
  const { thrown, rolling } = useThrow(slots, panel)
  const hero = state.hero!
  const slot = slots.find((s) => s.id === selected) ?? slots[0]

  const abilities = hero.abilities.map(ability).filter((a) => {
    if (a.kind === 'reroll') return isD20(slot)
    if (a.kind === 'addDie') return a.slots.includes(slot.kind)
    return false
  })
  const items = Object.keys(hero.inventory)
    .map(item)
    .filter((it) => (it.kind === 'slotDie' && it.slots.includes(slot.kind)) || (it.kind === 'reroll' && isD20(slot)))

  const keepsakeReady =
    !!today && isD20(slot) && state.perkWeek !== weekStart(today) && hasRerollKeepsake(state.campaignId, playedDates(state).length)
  const keepsake = rewardTheme(state.campaignId).keepsakes.find((k) => k.perk === 'reroll')

  const hasModifiers =
    keepsakeReady ||
    abilities.length + items.length > 0 ||
    (isD20(slot) && !!hero.boon) ||
    state.party.some((p) => !isFollower(member(p.defId)))

  return (
    <div ref={panel} className={`roll-panel${thrown ? ' thrown' : ''}${rolling ? ' rolling' : ''}`} aria-busy={rolling || undefined}>
      <div className="slots">
        {slots.map((s) => (
          <button
            key={s.id}
            className={`slot ${s.id === slot.id ? 'selected' : ''} ${isNat1(s) ? 'nat1' : ''} ${isNat20(s) ? 'nat20' : ''}`}
            onClick={() => setSelected(s.id)}
          >
            <span className="slot-label">{s.label}</span>
            <DieFace slot={s} />
            {s.die === 100 && (
              <small className="d100-split" title="Two d10s: tens + ones">
                {d100Parts(s.natural).join(' + ')}
                {s.natural === 100 ? ' (= 100)' : ''}
              </small>
            )}
            <span className="equation">
              <span className="term">
                {s.natural}
                <small>rolled</small>
              </span>
              {s.mods.map((m, i) => (
                <span key={i} className="term">
                  <i aria-hidden="true">{m.value >= 0 ? '+' : '−'}</i>
                  <span className="sr-only">{m.value >= 0 ? 'plus' : 'minus'}</span>
                  {Math.abs(m.value)}
                  <small>{m.label}</small>
                </span>
              ))}
            </span>
            <span className="total">
              <small>total</small>
              {slotTotal(s)}
            </span>
            {isNat1(s) && <span className="tag bad">Natural 1</span>}
            {isNat20(s) && <span className="tag good">Natural 20</span>}
          </button>
        ))}
      </div>

      {bands && slots.length === 1 && (
        <BandScale bands={bands} active={rolling ? undefined : bands.indexOf(pickBand(bands, slotTotal(slot), isNat1(slot)))} />
      )}

      {hasModifiers && (
      <div className="modifiers">
        <div className="mod-heading">Modify <b>{slot.label}</b></div>
        <div className="mod-buttons">
          {abilities.map((a) => {
            const left = usesLeft(hero, a)
            return (
              <button
                key={a.id}
                disabled={!abilityReady(hero, a)}
                onClick={() => dispatch({ type: 'USE_ABILITY', ability: a.id, slot: slot.id })}
                title={a.text}
              >
                {a.name} <small>({costLabel(a) ?? `${left} left`})</small>
              </button>
            )
          })}
          {keepsakeReady && today && (
            <button onClick={() => dispatch({ type: 'KEEPSAKE_REROLL', slot: slot.id, today })} title={`${keepsake?.name}: a free reroll, once a week`}>
              {keepsake?.name} <small>(free reroll, once a week)</small>
            </button>
          )}
          {isD20(slot) && hero.boon && (
            <button onClick={() => dispatch({ type: 'USE_BOON', slot: slot.id })}>Spend Boon (+d4)</button>
          )}
          {items.map((it) => (
            <button key={it.id} onClick={() => dispatch({ type: 'USE_ITEM', item: it.id, slot: slot.id })} title={it.text}>
              {it.name} <small>×{hero.inventory[it.id]}</small>
            </button>
          ))}
          {state.party.map((p, i) => {
            const def = member(p.defId)
            if (isFollower(def)) return null
            return (
              <button
                key={p.defId}
                disabled={p.usedPage}
                onClick={() => dispatch({ type: 'CALL_MEMBER', index: i, slot: slot.id })}
                title={def.abilities.map((a) => `${a.name}: ${a.suits.join('/')} ${a.target}+`).join('\n')}
              >
                Call {def.name} {p.usedPage && <small>(used)</small>}
              </button>
            )
          })}
        </div>
      </div>
      )}

      <button className="primary" onClick={() => dispatch({ type: 'CONFIRM' })}>
        {confirmLabel}
      </button>
    </div>
  )
}
