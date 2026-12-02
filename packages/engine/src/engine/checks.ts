// The modifiers on a check roll, shared by the roll itself (state.ts) and the
// option text that previews it (DayView), so the two never disagree.
import { d20Mods } from './combat'
import { ability } from './content'
import { passiveBonus } from './hero'
import { situationalMods } from './upgrades'
import type { Check, Hero, Mod } from './types'

/** The trait, page-wide bonuses and curses, then matching passive abilities, then situational upgrades. */
export function checkMods(hero: Hero, check: Check): Mod[] {
  const mods: Mod[] = d20Mods(hero, check.trait)
  for (const id of hero.abilities) {
    const a = ability(id)
    if (a.kind === 'passive' && a.tags.some((t) => check.tags?.includes(t))) {
      mods.push({ label: a.name, value: passiveBonus(hero, a) })
    }
  }
  mods.push(...situationalMods(hero, check))
  return mods
}

/** "+2", "+0" or "−1" (a true minus sign). */
export function signed(n: number): string {
  return n < 0 ? `−${-n}` : `+${n}`
}

/** "d20 + Intellect (+2) + Keen Eye (+1)": the roll at a glance. */
export function checkFormula(hero: Hero, check: Check): string {
  return ['d20', ...checkMods(hero, check).map((m) => `${m.label} (${signed(m.value)})`)].join(' + ')
}
