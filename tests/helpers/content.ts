// Reading a campaign's pages in tests: every effect, every line a player reads,
// and which campaigns share a style. Style suites (tests/campaigns/) pick their
// campaigns with these, so a new campaign is checked without new test code.
import { campaign } from '@questender/engine/campaign'
import { heroDef } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import type { Campaign, CampaignEntry, Day, Effect } from '@questender/engine/types'
import { heroPickPage } from './play'

export { heroPickPage }

export const WEEKDAY_WORDS = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?\b/

/** Every effect a page can apply: options, their bands, and fight and dogfight outcomes. */
export function effectsOf(p: Day): Effect[] {
  const out: Effect[] = []
  for (const st of p.steps) for (const o of st.options) {
    out.push(...(o.effects ?? []))
    for (const b of o.bands ?? []) out.push(...(b.effects ?? []))
  }
  for (const f of [p.combat, p.dogfight]) if (f) out.push(...(f.win ?? []), ...(f.lose ?? []))
  return out
}

/** Every line of a page a player can read. */
export function textsOf(p: Day): string[] {
  const out = [p.title, p.text, p.note ?? '', ...(p.opening ?? []).map((o) => o.text)]
  for (const st of p.steps) {
    out.push(st.title ?? '')
    for (const o of st.options) {
      out.push(o.label, o.result ?? '')
      for (const b of o.bands ?? []) out.push(b.text)
    }
  }
  if (p.combat) out.push(p.combat.intro, p.combat.winText, p.combat.loseText)
  return out
}

/** The bundled campaigns a style suite covers, loaded. The tutorial has its own suite (tutorial-campaign.test.ts). */
export function campaignsWhere(test: (e: CampaignEntry) => boolean): Campaign[] {
  return BUNDLED_CATALOG.filter((e) => !e.tutorial && test(e)).map((e) => campaign(e.id))
}

/** Level-ups the chosen hero receives: those on or after the hero pick (all of them when the hero is picked at the start). */
export function levelUpsForChosenHero(c: Campaign): number {
  const from = Math.max(0, heroPickPage(c))
  return c.pages.slice(from).filter((p) => effectsOf(p).some((e) => e.type === 'levelUp')).length
}

/** A hero's first name, as a whole word. */
export const heroFirstName = (id: string) => heroDef(id).name.split(' ')[0]
