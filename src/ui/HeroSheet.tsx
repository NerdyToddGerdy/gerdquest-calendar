import { campaign } from '@questender/engine/campaign'
import { ability, item, member } from '@questender/engine/content'
import { abilityBoost, maxHp, maxUses, stat, usesLeft, woundName } from '@questender/engine/hero'
import { rules } from '@questender/engine/ruleset'
import { isFollower } from '@questender/engine/followers'
import { abilityReady, costLabel, POOL_NAMES } from '@questender/engine/pools'
import { canChangeGear, combatInProgress, gearLockReason, type Action } from '@questender/engine/state'
import { TRAITS, TRAIT_NAMES } from '@questender/engine/types'
import { ItemTip } from './ItemTip'
import type { GameState, GearSlot } from '@questender/engine/types'
import { ShipSheet } from './ShipSheet'
import { Portrait } from './Portrait'
import { formatSigned as sign, STAT_LABEL, TRAIT_ABBR, usesPerLabel } from './format'

const SLOTS: GearSlot[] = ['head', 'body', 'hands', 'feet', 'trinket']

export function HeroSheet({ state, dispatch }: { state: GameState; dispatch: (a: Action) => void }) {
  const hero = state.hero!
  const max = maxHp(hero)
  const busy = !!state.pending
  const gearOk = canChangeGear(state)
  const gearLock = gearLockReason(state)
  const hasGearToSwap = Object.entries(hero.inventory).some(([id, n]) => n > 0 && item(id).kind === 'gear')
  const midFight = combatInProgress(state)
  const r = rules(state)

  return (
    <aside className="sheet">
      <div className="sheet-head">
        <Portrait id={hero.defId} name={hero.name} className="sheet-portrait" />
        <div>
          <h2>{hero.name}</h2>
          <div className="muted">
            Level {hero.level} {hero.title}, wielding {/^[aeiou]/i.test(hero.weapon) ? 'an' : 'a'} {hero.weapon.toLowerCase()}
          </div>
        </div>
      </div>

      <div className={`hp ${hero.hp / max <= 0.25 ? 'low' : hero.hp / max < 0.5 ? 'mid' : 'high'}`}>
        <div className="hp-bar"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled bar; <progress> cannot be styled to match across browsers
          role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={hero.hp} aria-label="Health">
          <div style={{ width: `${Math.max(0, Math.min(100, (hero.hp / max) * 100))}%` }} />
        </div>
        <span>
          {hero.hp} / {max} {STAT_LABEL.hp.toLowerCase()}
        </span>
      </div>

      <div className="stat-grid">
        <div><small>{STAT_LABEL.atk}</small><b>{sign(stat(hero, 'atk'))}</b></div>
        <div><small>{STAT_LABEL.def}</small><b>{sign(stat(hero, 'def'))}</b></div>
        <div><small>{STAT_LABEL.dmg}</small><b>d{hero.dmgDie}{stat(hero, 'dmg') ? sign(stat(hero, 'dmg')) : ''}</b></div>
        <div><small>{r.currencyName}</small><b>{hero.glint}</b></div>
      </div>

      <div className="traits">
        {TRAITS.map((t) => (
          <div key={t} title={TRAIT_NAMES[t]}>
            <small><abbr title={TRAIT_NAMES[t]}>{TRAIT_ABBR(t)}</abbr></small>
            <b>{sign(stat(hero, t))}</b>
          </div>
        ))}
      </div>

      <div className="virtue" title="Virtue: −10 to +10">
        <small>Virtue</small>
        <div className="virtue-track">
          {[...Array(21)].map((_, i) => (
            <span key={i} className={`${i - 10 === hero.virtue ? 'on' : ''} ${i === 10 ? 'zero' : ''}`} />
          ))}
        </div>
        <b>{sign(hero.virtue)}</b>
      </div>

      <div className="status">
        {hero.boon && <span className="tag good">Boon held</span>}
        {hero.poisoned && <span className="tag bad">{r.conditions.a.label}</span>}
        {hero.cursed && <span className="tag bad">{r.conditions.b.label}</span>}
        {hero.wounds.map((w, i) => (
          <span key={i} className="tag bad">Wound: {woundName(w)}</span>
        ))}
        {Object.entries(hero.pageBonus).map(([k, v]) => (
          <span key={k} className="tag">Today: {sign(v ?? 0)} {k === 'roll' ? 'all rolls' : k}</span>
        ))}
      </div>

      {(state.legacy?.length ?? 0) > 0 && (
        <>
          <h3>Legacy</h3>
          <ul className="legacy">
            {state.legacy!.map((id) => {
              const def = campaign(state.campaignId).legacy?.find((l) => l.id === id)
              return (
                <li key={id}>
                  <b>{def ? `Chapter ${def.chapter}: ${def.name}` : id}</b>
                  {def && <span className="muted small"> {def.text}</span>}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {hero.poolMax && Object.keys(hero.poolMax).length > 0 && (
        <div className="pools">
          {(Object.keys(hero.poolMax) as (keyof typeof POOL_NAMES)[]).map((p) => (
            <div key={p} className="pool" title={`${POOL_NAMES[p]} points — refilled on a Rest`}>
              <small>{POOL_NAMES[p]}</small>
              <b>
                {hero.pools?.[p] ?? 0}/{hero.poolMax![p]}
              </b>
            </div>
          ))}
        </div>
      )}

      <h3>Abilities</h3>
      <ul className="abilities">
        {hero.abilities.map(ability).map((a) => {
          const left = usesLeft(hero, a)
          const boost = abilityBoost(hero, a.id)
          const total = maxUses(hero, a)
          return (
            <li key={a.id}>
              <div>
                <b>{a.name}</b> <span className="muted small">{a.text}</span>
                {boost > 0 && <span className="tag good" title="A follower who shares this skill adds +1 while they stay."> +{boost} follower</span>}
              </div>
              {a.kind !== 'passive' && a.cost && <span className="tag">{costLabel(a)}</span>}
              {a.kind !== 'passive' && !a.cost && (
                <div className="pips" aria-label={`${usesPerLabel(total, a.per)}, ${left} left`}>
                  {[...Array(total)].map((_, i) => (
                    <span key={i} className={i < left ? 'on' : ''} aria-hidden="true" />
                  ))}
                  <small>{usesPerLabel(total, a.per)} · {left} left</small>
                </div>
              )}
              {a.kind === 'heal' && (
                <button disabled={busy || !abilityReady(hero, a)} onClick={() => dispatch({ type: 'USE_ABILITY', ability: a.id })}>
                  Use
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <h3>Gear {gearOk && <span className="tag good">can change now</span>}</h3>
      {gearLock && hasGearToSwap && <p className="muted gear-lock">{gearLock}</p>}
      <ul className="gear">
        {SLOTS.map((slot) => {
          const id = hero.gear[slot]
          return (
            <li key={slot}>
              <small>{slot}</small>
              <span>{id ? <ItemTip item={item(id)} /> : <span className="muted">—</span>}</span>
              {id && gearOk && <button onClick={() => dispatch({ type: 'UNEQUIP', slot })}>Remove</button>}
            </li>
          )
        })}
      </ul>

      <h3>Pack</h3>
      <ul className="inventory">
        {Object.entries(hero.inventory).length === 0 && <li className="muted">Empty</li>}
        {Object.entries(hero.inventory).map(([id, n]) => {
          const it = item(id)
          let button = null
          if (it.kind === 'gear') {
            button = <button disabled={!gearOk} title={gearLock ?? undefined} onClick={() => dispatch({ type: 'EQUIP', item: id })}>Equip</button>
          } else if (it.kind === 'heal') {
            button = <button disabled={busy || midFight} onClick={() => dispatch({ type: 'USE_ITEM', item: id })}>Drink</button>
          } else if (it.kind === 'pageBonus' || (it.kind === 'boon' && !hero.boon) || (it.kind === 'cure' && hero.wounds.length > 0)) {
            button = <button disabled={busy} onClick={() => dispatch({ type: 'USE_ITEM', item: id })}>Use</button>
          }
          return (
            <li key={id}>
              <span>
                <ItemTip item={it} /> {n > 1 && <small>×{n}</small>}
              </span>
              {button}
            </li>
          )
        })}
      </ul>

      <h3>Party</h3>
      {state.party.length === 0 ? (
        <p className="muted small">No companions yet.</p>
      ) : (
        <ul className="party">
          {state.party.map((p, i) => {
            const def = member(p.defId)
            if (isFollower(def)) {
              return (
                <li key={p.defId}>
                  <span>
                    <b>{def.name}</b> <small>upkeep {def.follower!.upkeep} {r.currencyName}/Rest</small>
                  </span>
                  {state.progress.rested && <button onClick={() => dispatch({ type: 'DISMISS', index: i })}>Dismiss</button>}
                </li>
              )
            }
            return (
              <li key={p.defId}>
                <span>
                  <b>{def.name}</b> <small>{p.hp}/{def.maxHp} hp</small>
                </span>
                <button disabled={busy || p.usedPage} onClick={() => dispatch({ type: 'CALL_MEMBER', index: i })} title="Draw for a healing ability outside of rolls">
                  {p.usedPage ? 'Used' : 'Call'}
                </button>
                {state.progress.rested && <button onClick={() => dispatch({ type: 'DISMISS', index: i })}>Dismiss</button>}
              </li>
            )
          })}
        </ul>
      )}
      {r.companions === 'party' && (
      <label className="small toggle">
        <input type="checkbox" checked={state.partyDice} onChange={() => dispatch({ type: 'TOGGLE_PARTY_DICE' })} />
        Use dice instead of cards for companions
      </label>
      )}
      <ShipSheet state={state} dispatch={dispatch} />
    </aside>
  )
}
