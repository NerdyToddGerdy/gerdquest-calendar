// Sky colours for the generic scenes (campaign skies load with their campaign, see sceneArt.ts), and the fallback for scene names with no
// art (e.g. a pack from storage naming art this build doesn't have; issue #90).
import type { ClassicScene, Scene as SceneKind } from '@questender/engine/types'
import { sceneCampaign } from './sceneArt'

export const SKIES: Record<ClassicScene, [string, string]> = {
  harbor: ['#1d3149', '#7b6a62'],
  tower: ['#22324a', '#c08a52'],
  cellar: ['#14110f', '#3a2d24'],
  depths: ['#07090c', '#1a2027'],
  seacave: ['#071a22', '#1e4a52'],
  inn: ['#2a1a12', '#7a4a26'],
  station: ['#101826', '#2c3b52'],
  bridge: ['#0b1220', '#1b2a3a'],
  space: ['#03040a', '#0d1430'],
  wreck: ['#0a0c10', '#2a2320'],
}

/** Drawn for a scene name no art exists for. */
export const FALLBACK_SCENE: SceneKind = 'inn'

/** The scene to draw: the one asked for if some art exists for it (a campaign's may still be loading), else the generic fallback. */
export function drawableScene(name: string): SceneKind {
  return Object.hasOwn(SKIES, name) || sceneCampaign(name) ? (name as SceneKind) : FALLBACK_SCENE
}
