/**
 * 3D physics dice for GerdQuest Calendar.
 *
 * A thin, typed layer over the vendored dice-box-threejs (see ../README.md).
 * The game always decides each number; a throw only shows it. The physics run
 * first, then the faces are relabelled so the die that lands shows `value`.
 */
import { DiceBox, type CustomColorset } from './DiceBox.js'

export type Sides = 4 | 6 | 8 | 10 | 12 | 20 | 100

export interface DieThrow {
  sides: Sides
  /** The number the game rolled; for a d100, 1–100. */
  value: number
}

/**
 * How the dice look: colours the browser's canvas understands. Give a list
 * of bodies to throw each die in one of them (picked at random); a numbers
 * list of the same length pairs up with it (body i gets numbers i).
 */
export interface DiceLook {
  /** The body of the die. */
  body: string | string[]
  /** The numbers on its faces. */
  numbers: string | string[]
  /** A thin outline around the numbers, or 'none'; a list pairs up like numbers. */
  outline?: string | string[]
  material?: 'plastic' | 'metal' | 'wood' | 'glass'
  /** A font family for the numbers, already loaded on the page. */
  font?: string
}

export interface DiceTray {
  /** Throws the dice; resolves once every die has come to rest. */
  throw(dice: DieThrow[], look: DiceLook): Promise<void>
  /**
   * Draws `shapes` (default: every die) once, unseen, in `look`, so a later
   * throw in that look starts at once. Call in idle time, a shape at a time.
   */
  prepare(look: DiceLook, shapes?: Shape[]): Promise<void>
  /**
   * Call after the container changes size, before throwing. `dieScale` draws
   * the dice smaller (below 1) or larger than full size, by sizing the table's
   * world to the container divided by it.
   */
  resize(dieScale?: number): void
  /** Removes the dice from the table. */
  clear(): void
  /** Frees the WebGL context and removes the canvas. */
  destroy(): void
}

/** Whether this browser can draw the 3D dice (WebGL). */
export function supports3d(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * The dice and forced results in the library's notation. A d100 is thrown
 * as a percentile die (00–90) and a d10 (0–9), as at the table: the game's
 * 100 shows "00" and "0"; the library counts those faces as 100 and 10.
 */
export function notation(dice: DieThrow[]): string {
  const parts: string[] = []
  const results: number[] = []
  for (const d of dice) {
    if (d.sides === 100) {
      const tens = Math.floor((d.value % 100) / 10) * 10
      const ones = d.value % 10
      parts.push('1d100', '1d10')
      results.push(tens === 0 ? 100 : tens, ones === 0 ? 10 : ones)
    } else {
      parts.push(`1d${d.sides}`)
      results.push(d.value)
    }
  }
  return `${parts.join('+')}@${results.join(',')}`
}

const MATERIAL: Record<NonNullable<DiceLook['material']>, string> = {
  plastic: 'none',
  metal: 'metal',
  wood: 'wood',
  glass: 'glass',
}

/** The library's die types, d100 being the percentile die. */
export type Shape = 'd4' | 'd6' | 'd8' | 'd10' | 'd100' | 'd12' | 'd20'
export const SHAPES: Shape[] = ['d20', 'd6', 'd8', 'd10', 'd12', 'd4', 'd100']

export interface TrayOptions {
  /** Called as a die knocks the table or another die, with how hard (0–1). */
  onImpact?: (strength: number) => void
}

/** Sets up a tray filling `container` (give it a size first). Call prepare() to warm it up. */
export async function createTray(container: HTMLElement, options: TrayOptions = {}): Promise<DiceTray> {
  const box = new DiceBox(container, {
    sounds: false,
    shadows: true,
    // No textures or sounds ship with the game: plain colours only.
    theme_customColorset: colorset({ body: '#ffffff', numbers: '#222222' }),
    light_intensity: 0.8,
    // Neutral light, so each style's colours come through true (the library's lights are warm yellow).
    color_spotlight: 0xfffaf2,
    color_sky: 0xffffff,
    color_ground: 0x8a8a92,
    gravity_multiplier: 800,
    // A gentler toss than the library's 1, so dice settle in a second or two.
    strength: 0.6,
    // Never more than ~2.5s of tumbling (150 physics steps or frames at 60/s).
    iterationLimit: 150,
    // Dice about 110px across on the game's page.
    baseScale: 180,
    // Count a die as landed after a third of a second at rest, not the library's 0.9s.
    sleepTimeLimit: 0.35,
    sleepSpeedLimit: 150,
    // Played back a third faster than real time: a throw takes about 1.5s.
    timeScale: 1.35,
    onImpact: options.onImpact,
  })
  // Faces drawn at most 512px square: sharp at the game's size, quick to make.
  box.DiceFactory.maxTextureSize = 512
  await box.initialize()
  let lookKey = ''
  const applyLook = async (look: DiceLook) => {
    const key = JSON.stringify(look)
    if (key === lookKey) return
    if (look.font) for (const s of SHAPES) {
      const preset = box.DiceFactory.get(s)
      if (preset) preset.font = look.font
    }
    await box.updateConfig({ theme_customColorset: colorset(look) })
    lookKey = key
  }
  return {
    async throw(dice, look) {
      if (dice.length === 0) return
      await applyLook(look)
      await box.roll(notation(dice))
    },
    async prepare(look, shapes = SHAPES) {
      await applyLook(look)
      box.warmUp(shapes)
    },
    resize: (dieScale = 1) => box.setDimensions({ x: container.clientWidth / dieScale, y: container.clientHeight / dieScale }),
    clear: () => box.clearDice(),
    destroy: () => box.destroy(),
  }
}

let looks = 0
function colorset(look: DiceLook): CustomColorset {
  return {
    // A fresh name each time: the library caches colour sets by name.
    name: `gq-${++looks}`,
    foreground: look.numbers,
    background: look.body,
    outline: look.outline ?? 'none',
    texture: 'none',
    material: MATERIAL[look.material ?? 'plastic'],
  }
}
