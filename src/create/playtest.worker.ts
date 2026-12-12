// Play-testing a draft (studio): the engine in a worker of its own, so every
// play-test registers the draft's heroes, foes and items afresh (the engine's
// registry keeps an id once it has it). Nothing here is saved anywhere.
import '@questender/engine/content/catalog'
import { unlockMet } from '@questender/engine/achievements'
import { campaign, registerCampaign } from '@questender/engine/campaign'
import { campaignHeroes, enemy as enemyDef, craftDef, KNOWN_IDS } from '@questender/engine/content'
import { parsePack } from '@questender/engine/packSchema'
import { canAdvance, initialState, meetsRequirement, optionShown, pendingSlots, reduce, type Action } from '@questender/engine/state'
import type { GameState } from '@questender/engine/types'
import type { PlayView, ToWorker } from './playtestMessages'

const ID = 'studio-playtest'
let s: GameState | null = null

function view(): PlayView {
  const c = campaign(ID)
  const st = s!
  // Once finished, dayIndex is past the end: keep showing the last page.
  const page = c.pages[Math.min(st.dayIndex, c.pages.length - 1)]!
  const p = st.progress
  return {
    index: Math.min(st.dayIndex, c.pages.length - 1),
    total: c.pages.length,
    title: page.title,
    text: page.text,
    image: page.image,
    hero: st.hero ? { name: st.hero.name, hp: st.hero.hp, glint: st.hero.glint, level: st.hero.level } : null,
    steps: page.steps.map((step, i) => ({
      title: step.title,
      chosen: p.steps[i] ?? null,
      result: p.results[i] ?? null,
      options: step.options.map((o, j) => ({ index: j, label: o.label, check: o.check?.trait, shown: optionShown(st, o), open: meetsRequirement(st, o.requires) })),
    })),
    pending: st.pending ? pendingSlots(st).map((r) => `${r.label}: rolled ${r.natural} on a d${r.die}${r.mods.map((m) => ` ${m.value >= 0 ? '+' : ''}${m.value} ${m.label}`).join('')}`) : [],
    fight: p.combat
      ? { won: p.combat.won, done: p.combat.done, foes: p.combat.enemies.map((e) => `${enemyDef(e.defId).name}${e.defeated ? ' (down)' : e.hp !== undefined ? ` ${e.hp}/${e.max}` : ''}`) }
      : p.dogfight
        ? { won: p.dogfight.won, done: p.dogfight.done, foes: p.dogfight.craft.map((x) => `${craftDef(x.defId).name}${x.downed ? ' (down)' : ''}`) }
        : // Not begun yet: the first roll starts it, once the page's steps are done.
          page.combat
          ? { won: false, done: false, started: false, foes: page.combat.enemies.map((e) => enemyDef(e).name) }
          : page.dogfight
            ? { won: false, done: false, started: false, foes: page.dogfight.craft.map((x) => craftDef(x).name) }
            : null,
    needsRest: !!page.rest && !p.rested,
    canAdvance: canAdvance(st),
    finished: st.finished,
    log: st.log.slice(0, 8).map((l) => l.text),
    earned: (c.achievements ?? []).filter((a) => unlockMet(st, a.when)).map((a) => a.name),
    heroes: c.startHero ? [] : campaignHeroes(c).map((h) => ({ id: h.id, name: h.name })),
  }
}

function act(a: Action) {
  const next = reduce(s!, a)
  s = next
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data
  try {
    if (m.type === 'start') {
      const c = parsePack({ ...m.pack, id: ID, tutorial: undefined, season: undefined }, KNOWN_IDS)
      if (!s) registerCampaign(c)
      // Like the game: the campaign's heroes, or the shared ones when it names none.
      const heroId = c.startHero ? undefined : (m.heroId ?? campaignHeroes(c)[0]?.id)
      s = reduce(initialState(), { type: 'NEW_GAME', seed: m.seed, campaignId: ID, heroId, startDate: '2000-01-03' })
    } else if (s) {
      if (m.type === 'act') act(m.action)
      if (m.type === 'roll') {
        // A fight round or a dogfight volley, whichever this page has.
        const before = s
        act({ type: 'ROLL_ROUND' })
        if (s === before) act({ type: 'ROLL_VOLLEY' } as Action)
      }
      if (m.type === 'next') act({ type: 'NEXT_DAY', today: '2100-01-01' })
    }
    self.postMessage({ type: 'view', view: view() })
  } catch (err) {
    self.postMessage({ type: 'error', message: (err as Error).message })
  }
}
