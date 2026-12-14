// A campaign's card on the New Campaign screen. The look is data on the
// campaign's catalog entry (`theme` in meta.ts, see CampaignTheme in
// engine/types.ts), so a campaign that arrives as data brings its own.
import type { CSSProperties } from 'react'
import { listCatalog } from '@questender/engine/campaign'
import type { CampaignTheme, Scene } from '@questender/engine/types'
import { drawableScene } from './sceneSkies'

/** Look and feel for a campaign's card on the New Campaign screen. */
export interface CardTheme {
  /** Which scene art to show as the card's banner (the generic scene when the name has no art). */
  scene: Scene
  /** Short mood line, e.g. "Ocean". */
  mood: string
  /** A few words that hint at what the story is about. */
  tags: string[]
  /** CSS class for the themed card: a hand-written theme in App.css, or the generic `theme-data`. */
  className: string
  /** Card colours for campaigns without a hand-written theme. */
  style?: CSSProperties
}

/** The card theme for a campaign, or undefined if its entry has none. */
export function campaignTheme(campaignId: string): CardTheme | undefined {
  return cardTheme(listCatalog().find((e) => e.id === campaignId)?.theme)
}

/** A card theme from theme data (a Bookshop listing brings its own). */
export function cardTheme(t: CampaignTheme | undefined): CardTheme | undefined {
  if (!t) return undefined
  const base = { scene: drawableScene(t.scene), mood: t.mood, tags: t.tags }
  if (t.className) return { ...base, className: t.className }
  const { light, dark } = t.color
  return {
    ...base,
    className: 'theme-data',
    style: {
      ['--theme' as string]: `light-dark(${light}, ${dark})`,
      ['--theme-ink' as string]: `light-dark(${light}, ${dark})`,
      ['--theme-ink-dark' as string]: dark,
      ['--theme-deep' as string]: `light-dark(color-mix(in srgb, ${light} 14%, #ffffff), color-mix(in srgb, ${dark} 16%, #0b0f14))`,
    },
  }
}
