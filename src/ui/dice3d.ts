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
import type { DiceLook, DiceTray, DieThrow } from '@gerdquest/dice'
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
/** How long the dice stay on the table after landing, then the fade. */
const REST_MS = 450
const FADE_MS = 300
/** The result never waits longer than this, however slow the device. */
const MAX_THROW_MS = 6000

let webgl: boolean | undefined
let layer: HTMLDivElement | undefined
let tray: Promise<DiceTray | null> | undefined
let fadeTimer: ReturnType<typeof setTimeout> | undefined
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

let diceModule: Promise<typeof import('@gerdquest/dice') | null> | undefined
const loadModule = () =>
  (diceModule ??= import('@gerdquest/dice').catch(() => {
    webgl = false
    return null
  }))

/**
 * Fetches the dice code in the background (call when a page with rolls is
 * shown), so the first roll needn't wait for the download.
 */
export function prepareDice() {
  if (!can3d()) return
  // Called on window: requestIdleCallback throws when detached from it.
  if ('requestIdleCallback' in window) window.requestIdleCallback(() => void loadModule())
  else setTimeout(() => void loadModule(), 1500)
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
 * Throws `dice` across the roll panel `over`; resolves when they have landed,
 * or at once if they can't be drawn. They rest a moment, then fade away.
 * However slow the device or the download, it resolves within MAX_THROW_MS,
 * so the result is never held back for long.
 */
export function throwDice(all: DieThrow[], look: DiceLook, over: Element): Promise<void> {
  const dice = all.filter((d) => SIDES.has(d.sides))
  if (dice.length === 0) return Promise.resolve()
  const id = ++current
  let late = false
  const deadline = new Promise<void>((done) =>
    setTimeout(() => {
      late = true
      // The result shows now; dice still in the air leave with it.
      if (id === current) layer?.classList.remove('on')
      done()
    }, MAX_THROW_MS),
  )
  return Promise.race([run(dice, look, over, () => late || id !== current), deadline])
}

async function run(dice: DieThrow[], look: DiceLook, over: Element, stale: () => boolean): Promise<void> {
  const el = ensureLayer()
  clearTimeout(fadeTimer)
  clearTimeout(clearTimer)
  // The table: the roll panel plus a margin, kept on screen. Sized before the
  // first tray is made, which needs a size to warm up in.
  const r = over.getBoundingClientRect()
  const left = Math.max(0, r.left - MARGIN)
  const top = Math.max(0, r.top - MARGIN)
  const right = Math.min(window.innerWidth, r.right + MARGIN)
  const bottom = Math.min(window.innerHeight, r.bottom + MARGIN)
  Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` })
  const t = await ensureTray(el)
  // Not ready in time (the result is already showing), or a newer roll took over.
  if (!t || stale()) return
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
  fadeTimer = setTimeout(away, REST_MS)
}

/** A CSS colour as rgb(), via a 1×1 canvas, so the dice can paint it (color-mix included). */
function solid(css: string, fallback: string): string {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const ctx = c.getContext('2d')
  if (!ctx) return fallback
  ctx.fillStyle = fallback
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * The dice look the player has on at `where`: the same colours the flat die
 * uses (--die-fill and --die-stroke, set by the chosen or campaign dice), so
 * dice earned in play are thrown in their own colours.
 */
export function lookAt(where: Element): DiceLook {
  const probe = document.createElement('span')
  probe.style.cssText =
    'position:absolute;visibility:hidden;color:var(--die-fill, var(--panel));background-color:var(--die-stroke, var(--accent));font-family:var(--display)'
  where.append(probe)
  const cs = getComputedStyle(probe)
  const look: DiceLook = {
    body: solid(cs.color, '#f6efe0'),
    numbers: solid(cs.backgroundColor, '#7a4a12'),
    // Outlined in the same colour, so the numbers read boldly on the faces.
    outline: solid(cs.backgroundColor, '#7a4a12'),
    material: 'plastic',
    font: cs.fontFamily.split(',')[0]?.trim().replace(/^["']|["']$/g, '') || 'Georgia',
  }
  probe.remove()
  return look
}
