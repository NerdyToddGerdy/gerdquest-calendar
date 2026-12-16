// Types for the parts of the vendored DiceBox (DiceBox.js) that index.ts uses.

export interface CustomColorset {
  name: string
  foreground: string | string[]
  background: string | string[]
  outline: string | string[]
  texture: string
  material: string
}

interface DicePresetLike {
  font: string
}

export interface DiceBoxOptions {
  assetPath?: string
  sounds?: boolean
  shadows?: boolean
  theme_customColorset?: CustomColorset | null
  theme_material?: string
  gravity_multiplier?: number
  light_intensity?: number
  color_spotlight?: number
  color_sky?: number
  color_ground?: number
  baseScale?: number
  strength?: number
  sleepTimeLimit?: number
  sleepSpeedLimit?: number
  iterationLimit?: number
  timeScale?: number
  onImpact?: (strength: number) => void
}

export declare class DiceBox {
  constructor(container: HTMLElement | string, options?: DiceBoxOptions)
  initialize(): Promise<void>
  updateConfig(options: DiceBoxOptions): Promise<void>
  roll(notation: string): Promise<unknown>
  clearDice(): void
  setDimensions(size: { x: number; y: number }): void
  warmUp(types?: string[]): void
  destroy(): void
  DiceFactory: { get(type: string): DicePresetLike | undefined; maxTextureSize?: number }
}
