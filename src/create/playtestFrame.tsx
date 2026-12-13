// The play-test frame (play/?playtest inside the creator page): the real game,
// with a draft loaded and a run of it on the desk. src/playtestGate.ts ran
// before any game code, so nothing here can reach this browser's real desk or
// account. A fresh frame for every start: the engine keeps a campaign id once
// it has it, so the creator page reloads the frame to play the draft again.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { storageIsolated } from '../playtestGate'
import { PLAYTEST_ID, type FromFrame, type ToFrame } from './playtestMessages'

const root = createRoot(document.getElementById('root')!)
const say = (m: FromFrame) => parent.postMessage(m, location.origin)
const fail = (message: string) => {
  say({ type: 'error', message })
  root.render(
    <main style={{ padding: 24 }}>
      <p>{message}</p>
    </main>,
  )
}

async function start(m: Extract<ToFrame, { type: 'start' }>) {
  const [{ localISO }, { alignedOnOrBefore, pageDate, pageEndDate, registerCampaign }, { campaignHeroes, KNOWN_IDS }, { parsePack }, { initialState, reduce }, { saveSlot }, { setPlaytestToday }, { applyTheme, readTheme }, { default: App }] =
    await Promise.all([
      import('@questender/engine/calendar'),
      import('@questender/engine/campaign'),
      import('@questender/engine/content'),
      import('@questender/engine/packSchema'),
      import('@questender/engine/state'),
      import('../save'),
      import('../playtestMode'),
      import('../theme'),
      import('../App'),
      import('../campaignPacks'),
    ])
  // The draft under an id of its own, as an ordinary campaign: no tutorial or season rules.
  const c = parsePack({ ...m.pack, id: PLAYTEST_ID, tutorial: undefined, season: undefined }, KNOWN_IDS)
  registerCampaign(c)
  const heroes = c.startHero ? [] : campaignHeroes(c).map((h) => ({ id: h.id, name: h.name }))
  const heroId = c.startHero ? undefined : (heroes.find((h) => h.id === m.heroId) ?? heroes[0])?.id
  // Day 1 on the campaign's own weekday, this week; "today" starts on the last page, so every day is open.
  const startDate = alignedOnOrBefore(c, localISO(new Date()))
  const days = c.pages.map((p, i) => ({ title: p.title, date: pageDate(c, i, startDate) }))
  const last = pageEndDate(c, c.pages.length - 1, startDate)
  const today = m.today && m.today >= startDate && m.today <= last ? m.today : last
  const run = reduce(initialState(), { type: 'NEW_GAME', seed: m.seed, campaignId: PLAYTEST_ID, heroId, startDate })
  if (!saveSlot(run)) throw new Error('This campaign has no hero to play as.')
  setPlaytestToday(today)
  applyTheme(readTheme())
  say({ type: 'started', days, heroes, heroId, today })
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

let started = false
addEventListener('message', (e: MessageEvent<ToFrame>) => {
  if (e.source !== parent || e.origin !== location.origin) return
  const m = e.data
  if (m.type === 'start' && !started) {
    started = true
    start(m).catch((err: unknown) => fail(`The play-test couldn't start: ${err instanceof Error ? err.message : String(err)}`))
  }
  if (m.type === 'today' && started) void import('../playtestMode').then(({ setPlaytestToday }) => setPlaytestToday(m.date))
})

if (!storageIsolated) fail("This browser won't let the play-test keep its own storage, so it can't run here without touching your desk.")
else say({ type: 'ready' })
