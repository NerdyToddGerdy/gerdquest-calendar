import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { maxHp, stat, woundName } from '@questender/engine/hero'
import { rules } from '@questender/engine/ruleset'
import type { GameState } from '@questender/engine/types'
import { Token } from './Token'

/** Phones get the dock; wider screens keep the sheet beside (or under) the page. */
const PHONE = '(max-width: 600px)'

function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia?.(PHONE)
      mq?.addEventListener('change', onChange)
      return () => mq?.removeEventListener('change', onChange)
    },
    () => window.matchMedia?.(PHONE).matches ?? false,
    () => false,
  )
}

const sign = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`)

/**
 * The hero on a phone: a bar locked to the bottom of the screen with the
 * hero's token in the middle (its rim is the health gauge) and the numbers
 * that matter mid-page on either side. Tapping it slides the full hero sheet
 * (`children`) up beneath it. On wider screens the bar is hidden and the
 * sheet sits in the layout as before.
 */
export function HeroDock({ state, border, children }: { state: GameState; border: string; children: ReactNode }) {
  const hero = state.hero!
  const phone = usePhone()
  const [open, setOpen] = useState(false)
  const bar = useRef<HTMLButtonElement>(null)
  const id = useId()
  const expanded = phone && open

  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      bar.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  const max = maxHp(hero)
  const share = Math.max(0, Math.min(1, hero.hp / max))
  const band = share <= 0.25 ? 'low' : share < 0.5 ? 'mid' : 'high'
  const r = rules(state)
  const troubles = [
    hero.poisoned && r.conditions.a.label,
    hero.cursed && r.conditions.b.label,
    ...hero.wounds.map((w) => `Wound: ${woundName(w)}`),
  ].filter(Boolean) as string[]
  const dmg = stat(hero, 'dmg')

  return (
    <div className={`hero-dock${expanded ? ' open' : ''}`}>
      {expanded && <div className="dock-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
      <button ref={bar} type="button" className="dock-bar" aria-expanded={expanded} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="dock-side dock-left">
          <span className={`dock-stat hp-stat ${band}`}>
            <b>
              {hero.hp}
              <span className="of">/{max}</span>
            </b>
            <small>Health</small>
          </span>
          <span className="dock-stat">
            <b>{hero.glint}</b>
            <small>{r.currencyName}</small>
          </span>
        </span>

        <span className="dock-center">
          <span className={`dock-token ${band}`}>
            <svg className="dock-ring" viewBox="0 0 100 100" aria-hidden="true">
              <circle className="track" cx="50" cy="50" r="47" pathLength={100} />
              <circle className="fill" cx="50" cy="50" r="47" pathLength={100} strokeDasharray={`${share * 100} 100`} />
            </svg>
            <Token avatar={hero.defId} border={border} size={58} />
            {troubles.length > 0 && <span className="dock-trouble" aria-hidden="true" />}
          </span>
          <span className="dock-name">
            {hero.name}
            <svg className="dock-chevron" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
              <path d="M2 8 L6 4 L10 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          {troubles.length > 0 && <span className="sr-only">{troubles.join(', ')}</span>}
        </span>

        <span className="dock-side dock-right">
          <span className="dock-stat">
            <b>{sign(stat(hero, 'atk'))}</b>
            <small>Attack</small>
          </span>
          <span className="dock-stat">
            <b>{sign(stat(hero, 'def'))}</b>
            <small>Defense</small>
          </span>
          <span className="dock-stat">
            <b>
              d{hero.dmgDie}
              {dmg ? sign(dmg) : ''}
            </b>
            <small>Damage</small>
          </span>
        </span>
      </button>
      <div id={id} className="dock-drawer" inert={phone && !open}>
        <div className="dock-drawer-inner">{children}</div>
      </div>
    </div>
  )
}
