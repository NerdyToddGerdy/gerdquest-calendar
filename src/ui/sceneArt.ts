// Per-campaign scene art and CSS, loaded with the campaign instead of in the
// play page's first download (issue #146). Each campaign with hand-drawn art
// has one lazy module in ./scenes/<id>.tsx: its scene drawings and skies, plus
// (by importing ./<id>.css) its card theme, ambient motion and page paper,
// edge and dice. Vite splits each into its own JS chunk with its CSS attached,
// and the service worker precaches it like every other built file, so
// campaigns still draw offline. Until a chunk arrives the generic scene
// (Scene.tsx / sceneSkies.ts, always bundled) is drawn in its place.
//
// To add a campaign's art: write src/ui/scenes/<id>.tsx (+ <id>.css) and add
// one entry to CAMPAIGN_ART below. Nothing else in the main bundle may import
// ./scenes/* (scripts/load-budget.mjs guards this).
import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { BOTTLEDWIND_SCENES, EMBER_SCENES, NEWYEAR_SCENES, SANTA_SCENES, STARWAKE_SCENES, THAW_SCENES, VERDANT_SCENES } from '@questender/engine/types'

export interface CampaignArt {
  art: Record<string, ReactNode>
  skies: Record<string, [string, string]>
}

interface Entry {
  /** The scene names this campaign draws (the engine's list, also used to type its pages). */
  scenes: readonly string[]
  load: () => Promise<CampaignArt>
}

/** Campaign id -> its scene names and lazy art module. Add new campaigns here. */
const CAMPAIGN_ART: Record<string, Entry> = {
  emberroad: { scenes: EMBER_SCENES, load: () => import('./scenes/emberroad').then((m) => ({ art: m.EMBER_ART, skies: m.EMBER_SKIES })) },
  starwake: { scenes: STARWAKE_SCENES, load: () => import('./scenes/starwake').then((m) => ({ art: m.STARWAKE_ART, skies: m.STARWAKE_SKIES })) },
  verdant: { scenes: VERDANT_SCENES, load: () => import('./scenes/verdant').then((m) => ({ art: m.VERDANT_ART, skies: m.VERDANT_SKIES })) },
  santa: { scenes: SANTA_SCENES, load: () => import('./scenes/santa').then((m) => ({ art: m.SANTA_ART, skies: m.SANTA_SKIES })) },
  newyear: { scenes: NEWYEAR_SCENES, load: () => import('./scenes/newyear').then((m) => ({ art: m.NEWYEAR_ART, skies: m.NEWYEAR_SKIES })) },
  thaw: { scenes: THAW_SCENES, load: () => import('./scenes/thaw').then((m) => ({ art: m.THAW_ART, skies: m.THAW_SKIES })) },
  bottledwind: { scenes: BOTTLEDWIND_SCENES, load: () => import('./scenes/bottledwind').then((m) => ({ art: m.BOTTLEDWIND_ART, skies: m.BOTTLEDWIND_SKIES })) },
}

const sceneOwner = new Map<string, string>()
for (const [id, e] of Object.entries(CAMPAIGN_ART)) for (const s of e.scenes) sceneOwner.set(s, id)

/** The campaign whose art draws this scene name, if any (the classic scenes belong to none). */
export const sceneCampaign = (scene: string): string | undefined => sceneOwner.get(scene)

/** The campaign a look (`<campaignId>-paper|edge|dice`) belongs to, if that campaign has lazy art/CSS. */
export function lookCampaign(lookId: string): string | undefined {
  const id = lookId.slice(0, Math.max(0, lookId.lastIndexOf('-')))
  return Object.hasOwn(CAMPAIGN_ART, id) ? id : undefined
}

/** The scene names a campaign draws with its own art (none for campaigns on the classic scenes). */
export const campaignScenes = (id: string): readonly string[] => (Object.hasOwn(CAMPAIGN_ART, id) ? CAMPAIGN_ART[id].scenes : [])

/** Every campaign id that has lazy art and CSS. */
export const artCampaignIds = (): string[] => Object.keys(CAMPAIGN_ART)

const loaded = new Map<string, CampaignArt>()
const pending = new Map<string, Promise<void>>()
let version = 0
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

/** Starts (once) downloading a campaign's art and CSS; resolves when it is ready, or quietly if it can't be fetched. */
export function loadCampaignArt(id: string): Promise<void> {
  const entry = Object.hasOwn(CAMPAIGN_ART, id) ? CAMPAIGN_ART[id] : undefined
  if (!entry || loaded.has(id)) return Promise.resolve()
  let p = pending.get(id)
  if (!p) {
    p = entry
      .load()
      .then((a) => {
        loaded.set(id, a)
        version++
        for (const l of listeners) l()
      })
      .catch(() => {})
      .finally(() => pending.delete(id))
    pending.set(id, p)
  }
  return p
}

/** Loads every campaign's art (tests, and screens that may show any campaign's look). */
export const loadAllCampaignArt = (): Promise<void> => Promise.all(artCampaignIds().map(loadCampaignArt)).then(() => {})

/** A loaded campaign scene's drawing and sky, or undefined while its chunk is still on the way. */
export function loadedScene(scene: string): { art: ReactNode; sky: [string, string] } | undefined {
  const id = sceneOwner.get(scene)
  const a = id ? loaded.get(id) : undefined
  return a && Object.hasOwn(a.art, scene) && Object.hasOwn(a.skies, scene) ? { art: a.art[scene], sky: a.skies[scene] } : undefined
}

/** Asks for these campaigns' art and CSS while the component is mounted, and re-renders when they arrive. */
export function useCampaignArt(ids: readonly (string | undefined)[]): void {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  )
  const key = ids.join(',')
  useEffect(() => {
    for (const id of key.split(',')) if (id) void loadCampaignArt(id)
  }, [key])
}
