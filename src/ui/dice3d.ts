/**
 * The 3D physics dice layer: one click-through canvas, laid over the roll
 * panel (and a margin around it) for each throw, that the dice tumble across. The dice code (@gerdquest/dice: three.js and cannon-es)
 * loads on the first roll, never with the game.
 *
 * The game has already decided every number; a throw only shows it. The
 * dice clack as they hit the table, and a natural 20 or 1 sounds when they
 * land (not when the button is pressed, which would give it away). Without
 * WebGL, when the player asks for reduced motion, or with 3D dice turned off
 * in Settings, there is no throw and
 * the roll panel shows its flat die straight away.
 */
import type { DiceTray, DieThrow } from '@gerdquest/dice'
import { playClack, playLanding } from '../sound/audio'
import { readString, writeString } from '../storage'

const PREF_KEY = 'questender.dice3d'
const SIDES = new Set([4, 6, 8, 10, 12, 20, 100])

/** The player's choice in Settings: 3D dice are on unless turned off. */
export function dice3dEnabled(): boolean {
  return readString(PREF_KEY) !== 'off'
}

export function setDice3dEnabled(on: boolean) {
  writeString(PREF_KEY, on ? 'on' : 'off')
}

/** How far past the roll panel the dice may roll. */
const MARGIN = 72
/** The fade when the dice leave the table. */
const FADE_MS = 300
/** The result never waits longer than this, however slow the device. */
const MAX_THROW_MS = 6000

let webgl: boolean | undefined
let layer: HTMLDivElement | undefined
let tray: Promise<DiceTray | null> | undefined
/** Takes landed dice off the table; set while they rest there. */
let dismiss: (() => void) | undefined
let clearTimer: ReturnType<typeof setTimeout> | undefined

/** Whether rolls are thrown as 3D dice on this device. */
export function can3d(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !dice3dEnabled()) return false
  if (webgl === undefined) {
    try {
      const c = document.createElement('canvas')
      webgl = !!(c.getContext('webgl2') ?? c.getContext('webgl'))
    } catch {
      webgl = false
    }
  }
  return webgl
}

function ensureLayer(): HTMLDivElement {
  if (!layer) {
    layer = document.createElement('div')
    layer.className = 'dice-layer'
    layer.setAttribute('aria-hidden', 'true')
    document.body.append(layer)
  }
  return layer
}

type Loaded = typeof import('@gerdquest/dice') & typeof import('./diceLook')
let diceModule: Promise<Loaded | null> | undefined
/** The dice code and the look reader, fetched together on first use. */
const loadModule = () =>
  (diceModule ??= Promise.all([import('@gerdquest/dice'), import('./diceLook')])
    .then(([dice, look]) => ({ ...dice, ...look }))
    .catch(() => {
      webgl = false
      return null
    }))

const idle = (f: () => void) => {
  // Called on window: requestIdleCallback throws when detached from it.
  if ('requestIdleCallback' in window) window.requestIdleCallback(f, { timeout: 4000 })
  else setTimeout(f, 200)
}

let prepared = ''

/**
 * Gets the dice ready in the background while the page is read, so the first
 * roll starts at once: fetches the code, sets up the 3D table, then draws each
 * die shape once, unseen, in the player's dice look at `where`. One step per
 * idle moment (d20 first), so the page never stutters. Call again after the
 * look may have changed; a look already prepared is skipped.
 */
export function prepareDice(where: Element) {
  if (!can3d()) return
  idle(() => {
    void (async () => {
      const m = await loadModule()
      if (!m || !where.isConnected) return
      const look = m.lookAt(where)
      const key = JSON.stringify(look)
      if (key === prepared) return
      prepared = key
      const el = ensureLayer()
      if (!el.style.width) sizeLayer(el, where)
      const t = await ensureTray(el)
      if (!t) return
      for (const shape of m.SHAPES) await new Promise<void>((done) => idle(() => void t.prepare(look, [shape]).finally(done)))
    })()
  })
}

function ensureTray(el: HTMLDivElement): Promise<DiceTray | null> {
  tray ??= loadModule()
    .then((m) => (m ? m.createTray(el, { onImpact: playClack }) : null))
    .catch(() => {
      webgl = false
      return null
    })
  return tray
}

let current = 0

/**
 * Throws `dice` across the roll panel `over`, in the dice look set there; resolves when they have landed,
 * or at once if they can't be drawn. They stay on the table until the player
 * clicks, presses a key or scrolls, or the next roll is thrown.
 * However slow the device or the download, it resolves within MAX_THROW_MS,
 * so the result is never held back for long.
 */
export function throwDice(all: DieThrow[], over: Element): Promise<void> {
  const dice = all.filter((d) => SIDES.has(d.sides))
  if (dice.length === 0) return Promise.resolve()
  const id = ++current
  let late = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<void>((done) => {
    timer = setTimeout(() => {
      late = true
      // The result shows now; dice still in the air leave with it.
      if (id === current) layer?.classList.remove('on')
      done()
    }, MAX_THROW_MS)
  })
  // Landed in time: the deadline mustn't take the resting dice away.
  const landed = run(dice, over, () => late || id !== current).finally(() => clearTimeout(timer))
  return Promise.race([landed, deadline])
}

/** Lays the dice layer over `over` and a margin around it, kept on screen. */
function sizeLayer(el: HTMLDivElement, over: Element) {
  const r = over.getBoundingClientRect()
  const left = Math.max(0, r.left - MARGIN)
  const top = Math.max(0, r.top - MARGIN)
  const right = Math.min(window.innerWidth, Math.max(left + 1, r.right + MARGIN))
  const bottom = Math.min(window.innerHeight, Math.max(top + 1, r.bottom + MARGIN))
  Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` })
}

async function run(dice: DieThrow[], over: Element, stale: () => boolean): Promise<void> {
  const el = ensureLayer()
  dismiss?.()
  clearTimeout(clearTimer)
  // The table: the roll panel plus a margin. Sized before the first tray is
  // made, which needs a size to start in.
  sizeLayer(el, over)
  const t = await ensureTray(el)
  const m = await loadModule()
  // Not ready in time (the result is already showing), or a newer roll took over.
  if (!t || !m || stale()) return
  const look = m.lookAt(over)
  t.clear()
  t.resize()
  el.classList.add('on')
  const away = () => {
    el.classList.remove('on')
    clearTimer = setTimeout(() => t.clear(), FADE_MS)
  }
  try {
    await t.throw(dice, look)
  } catch {
    away()
    return
  }
  if (stale()) {
    // Still tumbling when the result was shown: take the dice away.
    away()
    return
  }
  playLanding(
    dice.some((d) => d.sides === 20 && d.value === 20),
    dice.some((d) => d.sides === 20 && d.value === 1),
  )
  restUntilDismissed(away)
}

/**
 * Leaves the landed dice on the table until the player's next click, key
 * press or scroll (the table is fixed to the screen, so scrolling would leave
 * the dice over the wrong part of the page). A new roll also clears them.
 */
function restUntilDismissed(away: () => void) {
  const events = ['pointerdown', 'keydown', 'wheel', 'scroll', 'resize'] as const
  const done = () => {
    for (const e of events) window.removeEventListener(e, done, true)
    if (dismiss === done) dismiss = undefined
    away()
  }
  dismiss = done
  for (const e of events) window.addEventListener(e, done, { capture: true, passive: true })
}
